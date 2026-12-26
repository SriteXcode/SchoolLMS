import api from '@/lib/axios';

let cachedSchoolConfig = null;
let pendingConfigPromise = null;

export const getCachedSchoolConfig = async () => {
  if (cachedSchoolConfig) return cachedSchoolConfig;
  if (!pendingConfigPromise) {
    pendingConfigPromise = api
      .get('/management/school/config')
      .then((res) => {
        cachedSchoolConfig = res.data || null;
        return cachedSchoolConfig;
      })
      .catch(() => null)
      .finally(() => {
        pendingConfigPromise = null;
      });
  }
  return pendingConfigPromise;
};

export const setCachedSchoolConfig = (config) => {
  if (config && (config.name || config.schoolName)) {
    cachedSchoolConfig = config;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('schoolConfigUpdated', { detail: config }));
    }
  }
};

export const peekCachedSchoolConfig = () => cachedSchoolConfig;

export const formatSessionLabel = (config, fallbackLabel = '') => {
  if (fallbackLabel) return fallbackLabel;
  if (config?.sessionStart && config?.sessionEnd) {
    const start = new Date(config.sessionStart).getFullYear();
    const end = new Date(config.sessionEnd).getFullYear();
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      return `${start}-${String(end).slice(-2)}`;
    }
  }
  const yr = new Date().getFullYear();
  return `${yr}-${String(yr + 1).slice(-2)}`;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const DEFAULT_CREST_SVG = `
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">
    <path d="M32 5L54 13V30C54 44.5 44.2 55 32 59C19.8 55 10 44.5 10 30V13L32 5Z" fill="#0A4A8F" stroke="#F2A900" stroke-width="2.5"/>
    <path d="M21 24C25 22 28.5 22.5 32 25C35.5 22.5 39 22 43 24V40C39 38.5 35.5 39 32 41C28.5 39 25 38.5 21 40V24Z" fill="#FFFFFF"/>
    <path d="M32 25V41" stroke="#0A4A8F" stroke-width="2"/>
    <circle cx="32" cy="16" r="3" fill="#F2A900"/>
  </svg>
`;

export const printDocumentElement = (elementId, title = 'Official Document') => {
  const printContent = document.getElementById(elementId);
  if (!printContent) return;
  const WinPrint = window.open('', '_blank', 'width=960,height=740');
  if (!WinPrint) return;

  WinPrint.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
        <style>
          @page { size: auto; margin: 12mm; }
          body {
            margin: 0;
            padding: 20px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #FFFFFF;
            color: #0F172A;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="max-w-3xl mx-auto">
          ${printContent.innerHTML}
        </div>
        <script>
          window.onload = function () {
            var imgs = Array.prototype.slice.call(document.images || []);
            Promise.all(imgs.map(function (img) {
              if (img.complete) return Promise.resolve();
              return new Promise(function (resolve) {
                img.onload = resolve;
                img.onerror = resolve;
              });
            })).then(function () {
              setTimeout(function () {
                window.print();
                window.close();
              }, 250);
            });
          };
        </script>
      </body>
    </html>
  `);
  WinPrint.document.close();
};

export const getDocumentHeaderHtml = (
  schoolConfig,
  {
    docType = '',
    docNumber = '',
    docDate = '',
    statusLabel = '',
    sessionLabel = '',
  } = {}
) => {
  const name = escapeHtml(
    schoolConfig?.name || schoolConfig?.schoolName || 'Academic Institution'
  );
  const address = escapeHtml(
    schoolConfig?.address || 'Institutional Campus Address'
  );
  const session = escapeHtml(formatSessionLabel(schoolConfig, sessionLabel));

  const metaParts = [];
  if (schoolConfig?.phone) metaParts.push(`Tel: ${escapeHtml(schoolConfig.phone)}`);
  if (schoolConfig?.email) metaParts.push(`Email: ${escapeHtml(schoolConfig.email)}`);
  if (schoolConfig?.establishedYear) {
    metaParts.push(`Estd. ${escapeHtml(schoolConfig.establishedYear)}`);
  }
  metaParts.push(`Session: ${session}`);

  const logoHtml = schoolConfig?.logo
    ? `<img src="${escapeHtml(schoolConfig.logo)}" alt="${name} Logo" style="width:58px;height:58px;object-fit:contain;border-radius:6px;border:1px solid #E2E8F0;background:#FFFFFF;padding:3px;" />`
    : `<div style="width:58px;height:58px;">${DEFAULT_CREST_SVG}</div>`;

  const rightHtml = docType || docNumber || statusLabel
    ? `
      <div style="text-align:right;flex-shrink:0;">
        ${docType ? `<div style="display:inline-block;background:#0A4A8F;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;padding:4px 10px;border-radius:4px;">${escapeHtml(docType)}</div>` : ''}
        ${statusLabel ? `<div style="margin-top:4px;"><span style="display:inline-block;background:#E6FAF6;color:#0F766E;border:1px solid #99E2D4;font-size:9px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;padding:2px 8px;border-radius:999px;">${escapeHtml(statusLabel)}</span></div>` : ''}
        ${docNumber ? `<div style="margin-top:4px;font-family:monospace;font-size:11px;font-weight:700;color:#334155;">${escapeHtml(docNumber)}</div>` : ''}
        ${docDate ? `<div style="font-size:10px;color:#64748B;">Date: ${escapeHtml(docDate)}</div>` : ''}
      </div>
    `
    : '';

  return `
    <div style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding-bottom:10px;">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
          <div style="flex-shrink:0;">${logoHtml}</div>
          <div style="min-width:0;">
            <div style="font-size:18px;font-weight:800;color:#0A4A8F;text-transform:uppercase;letter-spacing:0.02em;line-height:1.15;">
              ${name}
            </div>
            <div style="font-size:11px;color:#475569;font-weight:500;margin-top:3px;">
              ${address}
            </div>
            <div style="font-size:10px;color:#64748B;font-weight:600;margin-top:4px;">
              ${metaParts.join(' &nbsp;|&nbsp; ')}
            </div>
          </div>
        </div>
        ${rightHtml}
      </div>
      <div style="height:3px;background:#0A4A8F;border-radius:2px;"></div>
      <div style="height:2px;background:#26BFA3;margin-top:2px;border-radius:2px;"></div>
    </div>
  `;
};

export const getWatermarkHtml = (schoolConfig) => {
  const name = escapeHtml(
    schoolConfig?.name || schoolConfig?.schoolName || 'Academic Institution'
  );
  const logoImg = schoolConfig?.logo
    ? `<img src="${escapeHtml(schoolConfig.logo)}" alt="Watermark" style="width:170px;height:170px;object-fit:contain;filter:grayscale(100%);margin-bottom:12px;" />`
    : `<div style="width:150px;height:150px;margin-bottom:12px;">${DEFAULT_CREST_SVG}</div>`;

  return `
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;user-select:none;overflow:hidden;z-index:0;">
      <div style="transform:rotate(-22deg);display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0.08;text-align:center;padding:20px;">
        ${logoImg}
        <div style="font-size:26px;font-weight:900;color:#0A4A8F;text-transform:uppercase;letter-spacing:0.18em;max-width:440px;line-height:1.2;">
          ${name}
        </div>
      </div>
    </div>
  `;
};
