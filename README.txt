QWKBUILD WEBSITE

QwkBuild Software Solutions
Build • Innovate • Grow

The website's contact form submits enquiries to an ASP.NET Core API. The API
stores enquiries in an Oracle Autonomous AI Database. Admin portal pages and
admin-only API endpoints are not part of this project.

For the recorded OCI configuration, deployment architecture, and troubleshooting
history, see DEPLOYMENT_GUIDE.md.

Automated GitHub deployment:
- The `main` branch is the deployment source of truth. The GitHub Actions
  workflow in `.github/workflows/deploy-oci.yml` builds from GitHub on a
  hosted runner, then deploys locally through a self-hosted runner on the OCI
  VM. It does not build from a developer's computer or require inbound SSH
  access from GitHub.
- Register the VM runner with the `qwkbuild-deploy` label, then set repository
  variables `OCI_HOST=144.24.135.240` and `OCI_RUNNER_ENABLED=true`. No GitHub
  Actions SSH secrets are required for this method. See DEPLOYMENT_GUIDE.md.
- The workflow keeps the Oracle wallet and `/etc/qwkbuild/qwkbuild-api.env`
  on the VM. It backs up deployed files, checks health, and restores the prior
  files if deployment fails.
- A manual run is available from the repository's **Actions** tab. Protect
  `main`, limit who can change workflow files or push deployment code, and do
  not run untrusted pull-request workflows on the self-hosted runner.

Backend:
- backend/QwkBuild.Api — ASP.NET Core 10 API
- backend/QwkBuild.Api/Features/Enquiries — enquiry endpoint, request, validation and handler
- backend/QwkBuild.Api/Infrastructure/OracleEnquiryRepository.cs — Oracle persistence
- backend/QwkBuild.Api/database/schema.sql — Oracle enquiries table
- deploy/oracle-linux — systemd and Nginx deployment templates

Manual initial deployment or recovery using the existing OCI Always Free VM
and an Always Free Autonomous Database:
1. In OCI, create an Autonomous AI Database (also shown as Autonomous Database)
   in the same region. Choose an Always Free eligible configuration and confirm
   the Always Free label before provisioning. This VM's 1 GB RAM is better
   reserved for Nginx and the API than for a self-hosted database.
2. Configure database network access so the database accepts connections only
   from the VM's public egress IP (or use a private endpoint if your VCN is
   configured for it). Do not open inbound database ports on the VM.
3. In the database's Database Actions, connect as ADMIN and create a dedicated
   application user with a strong password and limited quota:

   CREATE USER qwkbuild_app IDENTIFIED BY "REPLACE_WITH_A_STRONG_PASSWORD"
     DEFAULT TABLESPACE DATA TEMPORARY TABLESPACE TEMP QUOTA 100M ON DATA;
   GRANT CREATE SESSION TO qwkbuild_app;
   GRANT CREATE TABLE, CREATE SEQUENCE TO qwkbuild_app;

   Download the database-specific **Instance Wallet** from the Autonomous
   Database connection page; do not use a regional wallet. Copy the wallet zip
   securely to the VM, extract it under `/etc/qwkbuild/wallet`, and restrict
   access to the `qwkbuild` service user. The wallet is a credential: never
   commit it or send it in chat. Connect as `qwkbuild_app` and run
   `backend/QwkBuild.Api/database/schema.sql` once. The DDL uses an identity
   column; after provisioning, reconnect as ADMIN and run
   `REVOKE CREATE TABLE, CREATE SEQUENCE FROM qwkbuild_app;`.
4. Use the wallet's `tnsnames.ora` to choose the database's low- or medium-
   resource service alias. Keep the wallet on the VM; the connection string
   uses that alias and does not contain the wallet password:

   User Id=qwkbuild_app;Password=YOUR_DATABASE_PASSWORD;Data Source=YOUR_TNS_ALIAS

5. Build a self-contained Linux x64 publish from a machine with the .NET 10 SDK:

   cd backend\QwkBuild.Api
   dotnet publish -c Release -r linux-x64 --self-contained true -o "$env:TEMP\qwkbuild-publish"

   Return to the website root and copy the publish output, website files and
   service templates from PowerShell (replace `PUBLIC_IP` with the instance IP):

   cd ..\..
   ssh opc@PUBLIC_IP "mkdir -p /tmp/qwkbuild-web"
   scp -r "$env:TEMP\qwkbuild-publish" opc@PUBLIC_IP:/tmp/
   scp -r .\index.html .\styles.css .\api-config.js .\js .\images .\assets opc@PUBLIC_IP:/tmp/qwkbuild-web/
   scp .\deploy\oracle-linux\qwkbuild-api.service .\deploy\oracle-linux\nginx-qwkbuild.conf opc@PUBLIC_IP:/tmp/

6. On the VM, install Nginx and the website files:

   sudo dnf install -y nginx
   sudo install -d -o nginx -g nginx /var/www/qwkbuild
   sudo cp -a /tmp/qwkbuild-web/. /var/www/qwkbuild/
   sudo sed -i 's|window.QWKBUILD_API_BASE_URL = .*;|window.QWKBUILD_API_BASE_URL = "";|' /var/www/qwkbuild/api-config.js

   Transfer the wallet zip directly from your computer to the VM with SCP.
   Never commit or send the wallet through chat. Then create the service user,
   protect and extract the wallet, install the API, configure secrets, and
   install the service templates:

   sudo useradd --system --home-dir /opt/qwkbuild --shell /sbin/nologin qwkbuild
   sudo install -d -o root -g qwkbuild -m 0750 /etc/qwkbuild
   sudo install -d -o qwkbuild -g qwkbuild -m 0700 /etc/qwkbuild/wallet
   sudo unzip /tmp/Wallet_*.zip -d /etc/qwkbuild/wallet
   sudo chown -R qwkbuild:qwkbuild /etc/qwkbuild/wallet
   sudo chmod 0600 /etc/qwkbuild/wallet/*
   # Point Linux ODP.NET at the extracted wallet directory.
   sudo sed -i 's|?/network/admin|/etc/qwkbuild/wallet|' /etc/qwkbuild/wallet/sqlnet.ora
   sudo chown qwkbuild:qwkbuild /etc/qwkbuild/wallet/sqlnet.ora
   sudo chmod 0600 /etc/qwkbuild/wallet/sqlnet.ora
   sudo install -d -o qwkbuild -g qwkbuild /opt/qwkbuild/api
   sudo cp -a /tmp/qwkbuild-publish/. /opt/qwkbuild/api/
   sudo install -m 0600 /dev/null /etc/qwkbuild/qwkbuild-api.env
   sudo vi /etc/qwkbuild/qwkbuild-api.env
   sudo install -m 0644 /tmp/qwkbuild-api.service /etc/systemd/system/
   sudo install -m 0644 /tmp/nginx-qwkbuild.conf /etc/nginx/conf.d/qwkbuild.conf
   sudo chown -R nginx:nginx /var/www/qwkbuild
   sudo setsebool -P httpd_can_network_connect 1
   sudo nginx -t
   sudo systemctl daemon-reload
   sudo systemctl enable --now qwkbuild-api nginx

   The root-only environment file must contain:

   ConnectionStrings__Oracle=User Id=qwkbuild_app;Password=YOUR_DATABASE_PASSWORD;Data Source=YOUR_TNS_ALIAS
   Oracle__TnsAdmin=/etc/qwkbuild/wallet
   Cors__AllowedOrigins__0=https://your-domain.example

   Use your real TNS alias and site's exact HTTPS origin. Do not put credentials
   in source control. The API binds to `127.0.0.1:5080`; Nginx serves the
   website and proxies `/api/` on the same origin.
   The Nginx template names this VM's public IP so it takes precedence over
   Oracle Linux's default welcome page. If you use a domain, update
   `server_name` in `nginx-qwkbuild.conf` to that domain before installing it.
7. In the OCI subnet security list or NSG and VM firewall, allow SSH only from
   your trusted IP and public TCP 80/443 for the website. Keep API port 5080
   private. Configure TLS for your domain before production use; a domain may
   have a separate cost. Verify `/health` and submit a test enquiry.

Always Free eligibility is subject to OCI quotas, regional availability, and
the exact database configuration. Check the OCI Console's Always Free labels
and Cost Analysis; this project cannot verify your account or billing.

Local development:
- Install .NET 10 and an Oracle database with the schema from
  backend/QwkBuild.Api/database/schema.sql.
- Set `ConnectionStrings__Oracle` in the shell without saving credentials in
  source control. Set `ASPNETCORE_ENVIRONMENT=Development`, then run
  `dotnet run -- --urls http://localhost:5080`.
- Serve the website over HTTP (for example, VS Code Live Server on port 5500)
  and use `http://localhost:5080` for `QWKBUILD_API_BASE_URL`.
- For Autonomous Database locally, download and protect an Instance Wallet and
  set `Oracle__TnsAdmin` to its directory.
- The development OpenAPI document is at
  http://localhost:5080/openapi/v1.json.

Legacy MySQL migration files are retained as historical references only. They
are not used by the Oracle-backed API. Export and import existing enquiries
separately if you need to preserve data from the old MySQL database.
