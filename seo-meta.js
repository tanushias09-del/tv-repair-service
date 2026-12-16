(function () {
    const SITE_URL = "https://www.no1tvrepairservice.site";
    const BUSINESS_NAME = "NO.1 TV REPAIR IN NOIDA";
    const PHONE = "+918700239344";
    const EMAIL = "no1tvrepairservice@gmail.com";
    const LOGO_URL = `${SITE_URL}/image-removebg-preview (2).png`;

    const params = new URLSearchParams(window.location.search);
    const city = params.get("city");
    const brand = params.get("brand");
    const path = window.location.pathname.split("/").pop() || "index.html";

    // Dynamic Title & Description based on current page/city/brand
    let dynamicTitle = document.title;
    let dynamicDesc =
        document.querySelector('meta[name="description"]')?.getAttribute("content") ||
        "Independent LED, LCD, Smart & Android TV repair service in Ghaziabad, Noida & Delhi by NO.1 TV REPAIR IN NOIDA. Call +91 8700239344.";

    if (path === "city-brands.html" && city) {
        dynamicTitle = `${city} TV Repair Service — All Brands | ${BUSINESS_NAME}`;
        dynamicDesc = `Independent doorstep TV repair in ${city} for Sony, Samsung, LG, Mi, OnePlus, TCL & Panasonic. Call +91 8700239344.`;
    } else if (path === "locations.html" && city) {
        const brandLabel = brand ? `${brand} ` : "";
        dynamicTitle = `${brandLabel}TV Repair in ${city} — 1000+ Local Areas | ${BUSINESS_NAME}`;
        dynamicDesc = `Doorstep ${brandLabel}TV repair across sectors, blocks & colonies in ${city}. Fast diagnosis & transparent quote by NO.1 TV REPAIR IN NOIDA.`;
    }

    document.title = dynamicTitle;

    function setMeta(attrName, attrValue, content) {
        let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
        if (!tag) {
            tag = document.createElement("meta");
            tag.setAttribute(attrName, attrValue);
            document.head.appendChild(tag);
        }
        tag.setAttribute("content", content);
    }

    // Canonical URL
    const canonicalHref = `${SITE_URL}/${path}${window.location.search}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalHref);

    // Core SEO, Open Graph & Twitter Meta Tags
    setMeta("name", "description", dynamicDesc);
    setMeta("name", "robots", "index, follow, max-snippet:-1, max-image-preview:large");
    setMeta("name", "author", BUSINESS_NAME);
    setMeta("property", "og:site_name", BUSINESS_NAME);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:title", dynamicTitle);
    setMeta("property", "og:description", dynamicDesc);
    setMeta("property", "og:url", canonicalHref);
    setMeta("property", "og:image", LOGO_URL);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", dynamicTitle);
    setMeta("name", "twitter:description", dynamicDesc);

    // LocalBusiness + Service Structured Data (JSON-LD)
    const schemaData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "LocalBusiness",
                "@id": `${SITE_URL}/#localbusiness`,
                name: BUSINESS_NAME,
                url: SITE_URL,
                logo: LOGO_URL,
                image: LOGO_URL,
                telephone: PHONE,
                email: EMAIL,
                priceRange: "$$",
                address: {
                    "@type": "PostalAddress",
                    streetAddress: "Pragati Vihar, Khora Colony",
                    addressLocality: "Ghaziabad",
                    addressRegion: "Uttar Pradesh",
                    postalCode: "201307",
                    addressCountry: "IN"
                },
                areaServed: [
                    { "@type": "City", name: "Ghaziabad" },
                    { "@type": "City", name: "Noida" },
                    { "@type": "City", name: "Delhi" }
                ],
                knowsAbout: [
                    "LED TV Repair",
                    "LCD TV Repair",
                    "Smart TV Repair",
                    "Android TV Repair",
                    "Backlight Replacement",
                    "Motherboard Repair"
                ]
            },
            {
                "@type": "Service",
                name: dynamicTitle,
                provider: { "@id": `${SITE_URL}/#localbusiness` },
                areaServed: city || "Ghaziabad, Noida, Delhi",
                serviceType: "Independent Television Repair Service"
            }
        ]
    };

    const ldScript = document.createElement("script");
    ldScript.type = "application/ld+json";
    ldScript.textContent = JSON.stringify(schemaData);
    document.head.appendChild(ldScript);
})();
