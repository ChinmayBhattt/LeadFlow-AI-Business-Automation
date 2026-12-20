import ipaddress
import re
import socket
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

# Simple regex patterns for publicly visible contact details
EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_REGEX = re.compile(r"(?:\+?\d[\d\s\-().]{7,}\d)")

# Skip common fake/asset matches like image filenames
IGNORED_EMAIL_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp")

REQUEST_HEADERS = {
    "User-Agent": "LeadFlowAI-LearningScraper/1.0 (+educational-project)",
}


def validate_public_url(url: str) -> str:
    """Ensure URL is http/https and does not resolve to a private/local IP."""
    cleaned = url.strip()
    parsed = urlparse(cleaned)

    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Please enter a valid http:// or https:// URL.")

    hostname = parsed.hostname.lower()
    if hostname in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        raise ValueError("Localhost and private network URLs are not allowed.")

    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or None)
    except socket.gaierror:
        raise ValueError("Could not resolve website hostname.")

    for _, _, _, _, sockaddr in addr_info:
        ip = ipaddress.ip_address(sockaddr[0])
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        ):
            raise ValueError("Private or internal network destinations are blocked.")

    return cleaned


def fetch_html(url: str, max_redirects: int = 3) -> tuple[str, str]:
    """Fetch static HTML safely, checking redirects against SSRF rules."""
    current_url = validate_public_url(url)

    for _ in range(max_redirects + 1):
        response = requests.get(
            current_url,
            headers=REQUEST_HEADERS,
            timeout=8,
            allow_redirects=False,
        )

        if response.is_redirect and "location" in response.headers:
            next_url = urljoin(current_url, response.headers["location"])
            current_url = validate_public_url(next_url)
            continue

        response.raise_for_status()
        content_type = response.headers.get("Content-Type", "").lower()
        if "text/html" not in content_type and "application/xhtml" not in content_type:
            raise ValueError("The URL did not return an HTML webpage.")

        return current_url, response.text

    raise ValueError("Too many redirects while fetching the website.")


def extract_email(soup: BeautifulSoup, text: str) -> str | None:
    """Find first public email from mailto: links or page text."""
    for link in soup.find_all("a", href=True):
        href = link["href"].strip()
        if href.lower().startswith("mailto:"):
            candidate = href[7:].split("?")[0].strip().lower()
            if EMAIL_REGEX.fullmatch(candidate):
                return candidate

    for match in EMAIL_REGEX.findall(text):
        candidate = match.lower()
        if not candidate.endswith(IGNORED_EMAIL_SUFFIXES):
            return candidate
    return None


def extract_phone(soup: BeautifulSoup, text: str) -> str | None:
    """Find first public phone number from tel: links or page text."""
    for link in soup.find_all("a", href=True):
        href = link["href"].strip()
        if href.lower().startswith("tel:"):
            candidate = href[4:].strip()
            if len(re.sub(r"\D", "", candidate)) >= 7:
                return candidate

    for match in PHONE_REGEX.findall(text):
        digits = re.sub(r"\D", "", match)
        if 8 <= len(digits) <= 15:
            return match.strip()
    return None


def extract_business_info(final_url: str, html: str) -> dict:
    """Parse HTML with BeautifulSoup and return basic business details."""
    soup = BeautifulSoup(html, "html.parser")

    # 1. Website title
    title = soup.title.string.strip() if soup.title and soup.title.string else ""

    # 2. Website description
    meta_desc = soup.find("meta", attrs={"name": re.compile("^description$", re.I)})
    og_desc = soup.find("meta", attrs={"property": "og:description"})
    description = ""
    if meta_desc and meta_desc.get("content"):
        description = meta_desc["content"].strip()
    elif og_desc and og_desc.get("content"):
        description = og_desc["content"].strip()

    # 3. Company name
    og_site_name = soup.find("meta", attrs={"property": "og:site_name"})
    h1 = soup.find("h1")
    hostname = urlparse(final_url).hostname or ""
    company_name = ""
    if og_site_name and og_site_name.get("content"):
        company_name = og_site_name["content"].strip()
    elif title:
        company_name = title.split("|")[0].split("-")[0].strip()
    elif h1 and h1.get_text(strip=True):
        company_name = h1.get_text(strip=True)
    else:
        company_name = hostname.removeprefix("www.")

    # 4. Email & phone from visible HTML
    page_text = soup.get_text(separator=" ", strip=True)
    email = extract_email(soup, page_text)
    phone = extract_phone(soup, page_text)

    return {
        "url": final_url,
        "company_name": company_name,
        "email": email,
        "phone": phone,
        "title": title,
        "description": description,
    }


def scrape_website(url: str) -> dict:
    """Validate URL, fetch static HTML, and extract public business info."""
    final_url, html = fetch_html(url)
    return extract_business_info(final_url, html)
