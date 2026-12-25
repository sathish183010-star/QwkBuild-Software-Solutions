# QwkBuild Oracle Cloud Deployment Guide

Last updated: 2026-12-25

This guide records the QwkBuild website and API deployment to Oracle Cloud
Infrastructure (OCI), including the observed configuration, setup sequence,
troubleshooting, and remaining work. Passwords, wallet contents, private keys,
and other credentials are intentionally excluded.

## Deployment status

- Website: `http://144.24.135.240/`
- API health endpoint: `http://144.24.135.240/health`
- API service: `qwkbuild-api`
- Enquiries are stored in `QWKBUILD_APP.ENQUIRIES`. The owner confirmed that
  the table contains data.
- The site is HTTP-only. HTTPS has not been configured because no domain was
  available during deployment.
- GitHub Actions builds from the repository's `main` branch. The self-hosted
  runner service is active on the OCI VM under `/opt/actions-runner`; confirm
  it shows **Idle** in GitHub before setting `OCI_RUNNER_ENABLED=true`. Until
  then, the VM continues serving its existing deployment.
- The OCI account, VCN, subnet, VM, and Autonomous Database existed before the
  deployment work. Account signup and some network details were not captured;
  unknown values are identified below instead of being guessed.

## Architecture

```text
Browser
  └─ HTTP :80 → Nginx on the OCI VM
       ├─ Static website: /var/www/qwkbuild
       ├─ /api/* → ASP.NET Core API at 127.0.0.1:5080
       └─ /health → ASP.NET Core API at 127.0.0.1:5080/health

ASP.NET Core API
  └─ TCPS :1522 + instance wallet → Autonomous Database
       └─ QWKBUILD_APP.ENQUIRIES
```

Port `5080` is loopback-only on the VM. The database connection is outbound from
the VM; the database listener is not exposed as an inbound VM port.

## GitHub Actions deployment

The GitHub repository is the source of truth for subsequent builds:

`https://github.com/sathish183010-star/QwkBuild-Software-Solutions`

`.github/workflows/deploy-oci.yml` builds the .NET 10 API as a self-contained
Linux x64 application on a GitHub-hosted runner and prepares a production
website with a same-origin API base URL. It uploads a short-lived artifact,
then a self-hosted Linux x64 runner on the OCI VM downloads and deploys it
locally. This avoids opening inbound SSH to GitHub's changing hosted-runner IP
ranges. The deployment job is gated until `OCI_RUNNER_ENABLED` is set to
`true`.

### Register the runner on the OCI VM

1. In the repository, open **Settings → Actions → Runners → New self-hosted
   runner**, select **Linux** and **x64**, and follow GitHub's current download
   and extraction commands. Keep the registration token private; it expires
   and should be entered only in the VM terminal, never in chat or source
   control.
2. SSH to the VM as `opc` and create the runner directory under `/opt`, not
   under `/home/opc` (SELinux blocks systemd from executing runner files with
   the home-directory label):

   ```bash
   sudo install -d -o opc -g opc -m 0755 /opt/actions-runner
   cd /opt/actions-runner
   ```

   In GitHub's **Download** commands, skip the generated directory-creation
   commands (`mkdir actions-runner` and `cd actions-runner`) and run the
   download, checksum verification, and extraction commands in
   `/opt/actions-runner`. Run setup as `opc`, not as root. When configuring the
   runner, add the custom label `qwkbuild-deploy` (for example, add
   `--labels qwkbuild-deploy --unattended` to the generated `config.sh`
   command).
3. Restore SELinux labels, then install and start the runner as a service:

   ```bash
   sudo restorecon -RFv /opt/actions-runner
   sudo ./svc.sh install opc
   sudo ./svc.sh start
   ```

4. Confirm the runner appears **Idle** in the repository's Runners page. Under
   **Settings → Secrets and variables → Actions → Variables**, set:

   | Name | Value |
   |---|---|
   | `OCI_HOST` | `144.24.135.240` |
   | `OCI_RUNNER_ENABLED` | `true` |

5. From **Actions → Build and deploy to OCI → Run workflow**, select `main`.
   A successful deployment prints `DEPLOY_SUCCESS` after API and website health
   checks. Matching future pushes to `main` deploy automatically.

The runner connects outbound to GitHub; no new public SSH ingress rule is
needed. It runs as `opc`, which has passwordless sudo on this VM, so anyone
able to push deployment code to `main` can execute privileged deployment
commands. Protect `main`, restrict repository write access, and do not add
untrusted pull-request workflows to this self-hosted runner. The deployment
replaces contents only under `/opt/qwkbuild/api` and `/var/www/qwkbuild`,
backs up the previous files for rollback, and leaves the wallet and
`/etc/qwkbuild/qwkbuild-api.env` untouched.

The previous hosted-runner SSH approach used the repository secrets
`OCI_SSH_PRIVATE_KEY` and `OCI_KNOWN_HOSTS`; this self-hosted workflow does not
use them. After confirming the runner deployment works, remove those unused
secrets and remove the matching public key from the VM's
`/home/opc/.ssh/authorized_keys` if you added it for that approach.

## OCI account and region

The existing tenancy is named **QwkBuild** and its home region is **India South
(Hyderabad)**, region key `ap-hyderabad-1`. The OCI account was already in use;
account signup, billing profile, and identity setup were not part of this
deployment and their details were not recorded.

The VM was in the QwkBuild root compartment. The database compartment was not
recorded; no separate application compartment was documented.

### Recreating from a new OCI account

The original account already existed, so these are general setup steps rather
than a record of the original signup screens:

1. Create an OCI account through Oracle Cloud signup, complete any requested
   email/phone and billing verification, and select the intended home region.
   This deployment uses Hyderabad (`ap-hyderabad-1`).
2. Sign in to the OCI Console and select the Hyderabad region. Use the root
   compartment for a small personal deployment or create a dedicated
   application compartment and consistently place the VM and database there.
3. Create the network and compute resources described below, then provision the
   Autonomous Database in the same region.
4. Confirm the account's Always Free eligibility and resource limits in the
   OCI Console; account signup or region selection alone does not guarantee
   Always Free capacity.

## VCN, subnet, and network access

### Observed configuration

| Item | Recorded value |
|---|---|
| VCN | `Virtual Cloud Network 1` |
| VM private IP | `10.0.0.221` |
| VM public IP | `144.24.135.240` |
| Database access | IP allowlist was used; the VM public IP was included |
| Database `networkAccessType` | Returned `null` in the OCI CLI query |
| Allowlist values reported at the time | VM public IP and administrator client IPs; personal client IPs are omitted |

The allowlist can become stale when client public IPs change. Check the current
rules under **Autonomous Database → QwkBuildDB → Network → Access control list**.
Keep the VM entry, add only required client addresses, and do not use
`0.0.0.0/0` for database access.

The subnet name and CIDR, VCN CIDR, route table, Internet Gateway, security-list
or NSG names, and exact ingress-rule sources were not retained in the deployment
record. Verify them in **Networking → Virtual Cloud Networks → Virtual Cloud
Network 1** before changing networking.

### Network requirements for recreating the deployment

For a public website on a VM:

1. Use a VCN with an Internet Gateway and a public subnet.
2. The public subnet route table needs a default route (`0.0.0.0/0`) to the
   Internet Gateway, and the VM VNIC needs a public IP.
3. Allow inbound SSH (`TCP 22`) only from the administrator's current public IP
   as a `/32`.
4. Allow inbound HTTP (`TCP 80`) for the public preview. Add HTTPS (`TCP 443`)
   only when a domain and TLS certificate are configured.
5. Do not expose API port `5080` to the Internet.
6. Permit the VM to make the required outbound TCPS connection to the
   Autonomous Database on port `1522`.
7. Restrict the Autonomous Database access control list to the VM's public
   egress IP and any administrator client IPs that need Database Actions access.

These are recreation requirements, not a claim that the original subnet rules
had these exact names or CIDRs.

### Creating the VCN and subnet for a fresh deployment

In the OCI Console, open **Networking → Virtual Cloud Networks** and use the
VCN wizard that creates a VCN with Internet Connectivity. Choose a VCN/subnet
CIDR that does not overlap any existing network. The wizard should create or
associate an Internet Gateway, a public subnet, a route table with
`0.0.0.0/0` routed to that gateway, and a security list. Review the generated
rules before launching the VM:

- SSH (`TCP 22`): administrator's current public IP with a `/32` source.
- HTTP (`TCP 80`): public while the site is an HTTP preview.
- HTTPS (`TCP 443`): add when a domain and TLS are configured.
- Do not add a public ingress rule for the API's `5080` port or the database's
  `1522` listener.

Create the VM VNIC in that public subnet and assign a public IPv4 address. The
exact CIDR values for the deployed VCN/subnet were not preserved, so use the
OCI Console to inspect the existing network rather than copying example CIDRs.

## Compute instance

| Item | Recorded value |
|---|---|
| Instance name | `E-Commerce Server` |
| Shape | `VM.Standard.E2.1.Micro` |
| Capacity | 1 OCPU, 1 GB RAM; shown as Always Free |
| Operating system | Oracle Linux 9.8, x86-64 |
| Availability domain / fault domain | `AD-1` / `FD-2` |
| SSH account | `opc` |

The API was published as a self-contained Linux x64 application, so a separate
.NET runtime installation on the VM was not needed. Nginx serves the static
site; the VM's limited memory is not used to host the database.

## Autonomous Database

| Item | Recorded value |
|---|---|
| Database name | `QwkBuildDB` |
| Service | Autonomous AI Database (also labeled Autonomous Database in OCI) |
| Workload | Transaction Processing |
| Region | `ap-hyderabad-1` |
| Pricing selection | Always Free at creation, subject to OCI eligibility and quotas |
| Application service alias | `qwkbuild_medium` |
| Database transport | TCPS, port `1522` |
| Application schema | `QWKBUILD_APP` |
| Application account status | `OPEN` |
| Tablespace / quota | `DATA`, 100 MiB |

An instance-specific wallet was downloaded and installed on the VM at
`/etc/qwkbuild/wallet`. The wallet must remain private and must not be committed
to source control.

The wallet's original `sqlnet.ora` used the placeholder directory
`?/network/admin`. It was changed on the VM to use the explicit wallet directory
`/etc/qwkbuild/wallet`, which fixed the API's Oracle connection timeout.

### Application user and schema

`QWKBUILD_APP` owns `ENQUIRIES`, its identity column, primary-key constraint,
and application indexes. The schema is defined in
`backend/QwkBuild.Api/database/schema.sql`.

The app user was created with a 100 MiB quota on `DATA`. `CREATE SESSION` is
needed for API connections. In this environment, provisioning failed with
`ORA-01031` when only `CREATE TABLE` was temporarily granted; it succeeded after
`CREATE SEQUENCE` was temporarily granted as well. After provisioning, both
temporary privileges were revoked. Do not leave schema-creation privileges on
the running application account.

To inspect stored enquiries in Database Actions, use a SQL Worksheet and query
the application schema explicitly if signed in as `ADMIN`:

```sql
SELECT id, name, email, mobile_number, company, message, is_read, created_at_utc
FROM QWKBUILD_APP.ENQUIRIES
ORDER BY created_at_utc DESC
FETCH FIRST 50 ROWS ONLY;
```

If signed in as `QWKBUILD_APP`, use `FROM ENQUIRIES`. Enquiry rows contain
personal contact information; do not share query results or screenshots
publicly.

## VM application configuration

### Website and API files

- Website root: `/var/www/qwkbuild`
- API publish directory: `/opt/qwkbuild/api`
- API service account: `qwkbuild`
- API environment file: `/etc/qwkbuild/qwkbuild-api.env`
- Wallet directory: `/etc/qwkbuild/wallet`
- Nginx site config: `/etc/nginx/conf.d/qwkbuild.conf`
- systemd unit: `/etc/systemd/system/qwkbuild-api.service`

The API environment file is root-managed and must not be committed or printed.
Its required settings have this shape; replace placeholders locally and never
put real secrets in this document:

```text
ConnectionStrings__Oracle=User Id=QWKBUILD_APP;Password=<database-secret>;Data Source=qwkbuild_medium
Oracle__TnsAdmin=/etc/qwkbuild/wallet
Cors__AllowedOrigins__0=http://144.24.135.240
```

The allowed origin must exactly match the site origin, including its scheme and
domain. When moving to HTTPS or a domain, update the origin and Nginx
`server_name`.

### API service

The service runs as `qwkbuild`, loads
`/etc/qwkbuild/qwkbuild-api.env`, and binds Kestrel to
`http://127.0.0.1:5080`. It restarts on failure and uses systemd hardening
settings from `deploy/oracle-linux/qwkbuild-api.service`.

### Nginx and SELinux

Nginx serves `/var/www/qwkbuild`, proxies `/api/` to the loopback API, and
proxies `/health` to the API health endpoint. The deployed site config is based
on `deploy/oracle-linux/nginx-qwkbuild.conf`.

SELinux required two deployment considerations:

- Restore the correct file labels on the website/API files after copying them.
- Allow Nginx to connect to the loopback API with
  `httpd_can_network_connect`.

Do not open port `5080` to work around an Nginx or SELinux issue.

## Initial/manual deployment sequence

This is the sequence used for the application layer; the account and core OCI
network resources were already present. For normal subsequent releases, use
the GitHub Actions deployment above after configuring its repository secrets
and variable.

1. Publish the API from the project root using the .NET 10 SDK:

   ```powershell
   dotnet publish .\backend\QwkBuild.Api\QwkBuild.Api.csproj `
     -c Release -r linux-x64 --self-contained true -o "$env:TEMP\qwkbuild-publish"
   ```

2. Copy the self-contained API publish and the static site (`index.html`,
   `styles.css`, `api-config.js`, `js`, `images`, and `assets`) to the VM using
   SCP. Do not copy the SSH private key or wallet into the project.
3. Install Nginx, create the `qwkbuild` service account and protected
   directories, install the API and website files, and apply the Nginx/systemd
   templates.
4. Install the Autonomous Database instance wallet at
   `/etc/qwkbuild/wallet`, set restrictive ownership and permissions, and
   update the wallet `sqlnet.ora` directory to the explicit path.
5. Populate `/etc/qwkbuild/qwkbuild-api.env` with the Oracle connection,
   wallet path, and exact site origin. Protect it from non-root access.
6. Create `QWKBUILD_APP`, grant only what is needed to connect, and provision
   `schema.sql`. If provisioning requires temporary `CREATE TABLE` and
   `CREATE SEQUENCE` grants, revoke both immediately after the schema is
   created.
7. Test Nginx configuration, enable/start Nginx and `qwkbuild-api`, and verify
   the local and public health endpoints.

Useful checks on the VM:

```bash
sudo nginx -t
sudo systemctl is-active nginx qwkbuild-api
curl -fsS http://127.0.0.1:5080/health
curl -fsS http://127.0.0.1/health
```

From a client, verify `http://144.24.135.240/` and
`http://144.24.135.240/health`. The contact-form write path was later confirmed
by the owner by viewing rows in the application table. Do not submit real
customer data over HTTP.

## Issues encountered and resolutions

| Issue | Resolution |
|---|---|
| OCI Database Actions returned `403 IP Address Rejected` | Added the required client IP to the Autonomous Database access-control list while retaining the VM IP. Avoided an open-to-all rule. |
| OCI console opened the unrelated MySQL HeatWave on AWS page | Returned to **Oracle AI Database → Autonomous AI Databases → QwkBuildDB → Database Actions**. |
| SSH and package installation temporarily stalled; the VM stopped responding | Waited for the VM to return to Running, then reconnected over SSH and continued. |
| OCI Run Command remained in an accepted/visible state without an exit result | Did not assume it had run; continued using the working SSH session instead. |
| Public HTTP initially timed out | Completed Nginx/public ingress setup and verified the site over HTTP. Exact historical subnet rule names and CIDRs were not recorded. |
| Static website access was affected by SELinux labels | Restored the correct labels and enabled Nginx's required network-connect SELinux boolean. |
| systemd could not execute the API due to file permissions | Corrected API executable ownership/mode and SELinux context; the service then started. |
| An application database password needed to be replaced during setup | Reset it privately in Database Actions and updated the VM's protected environment file. No password value is recorded here. |
| API Oracle connection timed out (`ORA-50000`) | The wallet `sqlnet.ora` used `?/network/admin`; replacing it with `/etc/qwkbuild/wallet` fixed the connection. |
| Enquiry insert failed with `ORA-00942` | `QWKBUILD_APP.ENQUIRIES` did not exist. Created the table, primary key, and indexes from the project schema. |
| Schema DDL failed with `ORA-01031` after granting only `CREATE TABLE` | Temporarily granted both `CREATE TABLE` and `CREATE SEQUENCE`, applied the schema, and revoked both. |
| `network-access-type` was entered as a Cloud Shell command | It is an OCI data field, not a shell command; the database properties were read using the OCI CLI. |
| `SELECT * FROM ENQUIRIES` in Database Actions showed no rows | The worksheet was signed in as `ADMIN`; use the schema-qualified `QWKBUILD_APP.ENQUIRIES` table to inspect application data. |
| GitHub-hosted Actions deployment timed out connecting to VM port 22 | The connection timed out before SSH authentication; no VM deployment changes were made. Switched deployment to a self-hosted runner on the VM, avoiding inbound SSH from hosted runners. The Node.js deprecation annotation was a warning, not the cause. |
| systemd runner service failed with `203/EXEC` and `Permission denied` | SELinux was enforcing and the runner under `/home/opc/actions-runner` had the `user_home_t` label. Moved it to `/opt/actions-runner`, restored SELinux labels, and reinstalled the service. |

## Remaining work and operational cautions

- Register the self-hosted runner and set `OCI_RUNNER_ENABLED=true` to enable
  automatic deployment from `main`.
- Configure a domain and TLS certificate, allow TCP `443`, and redirect HTTP to
  HTTPS before collecting real contact information.
- Verify the actual VCN CIDR, subnet CIDR, route table, Internet Gateway, and
  security-list/NSG rules in OCI; those exact values were not preserved.
- Review current Autonomous Database access-control entries when client or VM
  public IPs change.
- Confirm Always Free eligibility and usage in the OCI Console; eligibility
  depends on tenancy limits, region, and current Oracle terms.
- Keep the wallet, API environment file, database passwords, SSH private key,
  and enquiry data out of source control and chat.
