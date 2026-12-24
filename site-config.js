// site-config.js — Master Contact Config
window.SITE_CONFIG = {
  phone: "2323232323",
  phoneFormatted: "+91 23232-32323",
  whatsapp: "912323232323",
  oldPhones: ["2323232323", "912323232323", "+912323232323", "+91 2323232323", "87002-39344"]
};

(function applyMasterPhone() {
  const cfg = window.SITE_CONFIG;
  if (!cfg) return;

  function updateDom() {
    // 1. Update tel: and wa.me / whatsapp links
    document.querySelectorAll('a[href^="tel:"], a[href*="wa.me"], a[href*="whatsapp.com"]').forEach(a => {
      let href = a.getAttribute('href') || '';
      cfg.oldPhones.forEach(old => {
        if (href.includes(old)) {
          href = href.replaceAll(old, href.includes('wa.me') || href.includes('whatsapp') ? cfg.whatsapp : cfg.phone);
        }
      });
      a.setAttribute('href', href);
    });

    // 2. Replace visible phone number text inside body
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      let txt = node.nodeValue;
      let changed = false;
      cfg.oldPhones.forEach(old => {
        if (txt.includes(old)) {
          txt = txt.replaceAll(old, old.startsWith('+91') ? cfg.phoneFormatted : cfg.phone);
          changed = true;
        }
      });
      if (changed) node.nodeValue = txt;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateDom);
  } else {
    updateDom();
  }
})();
