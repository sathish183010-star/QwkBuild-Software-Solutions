export async function submitEnquiry(enquiry) {
  const apiBaseUrl = window.QWKBUILD_API_BASE_URL.replace(/\/+$/, "");
  const response = await fetch(`${apiBaseUrl}/api/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(enquiry)
  });

  if (!response.ok) {
    throw new Error(`Enquiry submission failed with status ${response.status}`);
  }
}
