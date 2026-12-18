# سوبر ماركت عطاء

- `index.html` + `js/account.js` + `css/account.css`: صفحة الزبون (رابط خاص + اسم + هاتف).
- `ledger.html` + `js/ledger.js` + `css/ledger.css`: دفتر الدين لصاحب المحل.
- `js/common.js`: دوال مشتركة. `js/qr.js`: مولّد رمز QR.
- الدفتر مشفّر (AES-256) على فرع `data`، وحسابات الزباين مشفّرة في `public.json`.
