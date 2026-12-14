# Government School Basantpur — website + server

Is folder mein 3 cheezein hain: `index.html` (website), `server.js` (backend), `package.json`.
Server data ko sabke liye shared rakhta hai: koi bhi notice, comment, photo, admission, attendance ya book PDF add kare, to sab users ko dikhta hai.

## Computer par chalane ke liye (test)
1. Node.js 18 ya naya install karein (nodejs.org).
2. Is folder mein terminal kholein aur chalayein:
   `ADMIN_CODE=school123 TEACHER_CODE=teacher123 node server.js`
   (Windows PowerShell: `$env:ADMIN_CODE="school123"; $env:TEACHER_CODE="teacher123"; node server.js`)
3. Browser mein http://localhost:3000 kholein.

## Internet par deploy karne ke liye
Kisi bhi Node.js hosting par ye folder daalein (Railway, Render, VPS, etc). Start command: `npm start`.

Zaroori settings (Environment variables):
- `ADMIN_CODE`   — school ka setup code. Sirf principal pehli baar PIN banane ke liye use karega.
- `TEACHER_CODE` — school code. Teacher apna login banate waqt ye code daalenge. Principal teachers ko batayega.
- `DATA_DIR`     — jahan data save hoga. **Ye folder permanent storage (disk/volume) par hona chahiye.**
  Free plans par aksar disk permanent nahi hota: restart par saara data (notice, photo, PDF) udd sakta hai.
  Isliye persistent volume wala plan lein, aur `DATA_DIR` ko us volume ke path par set karein (jaise `/data`).
- `PORT` — hosting khud set karti hai.

## Pehli baar
1. Website kholein, Login dabayein, "Principal" chunein.
2. Setup code (`ADMIN_CODE`) aur apna PIN (4 se 8 ank) daalein. Ye principal login ban jayega.
3. Teachers: Login -> Teacher -> "New teacher? Create my login" -> naam, mobile, PIN aur school code.
4. Students/parents ko login nahi chahiye. Wo seedhe website kholkar dekh sakte hain, comment likh sakte hain aur problem bhej sakte hain.

## Backup
`DATA_DIR` ke andar `db.json` aur `files/` folder ki copy time-time par rakhein. Saara data wahi hai.

## Kaun kya kar sakta hai (server khud rokta hai)
- Student/Parent: dekh sakta hai; comment aur help-desk problem bhej sakta hai.
- Teacher: notice, photo, attendance, admission, homework, book PDF.
- Principal: sab kuch, aur holidays, mid-day menu, class teachers, logo, teacher attendance.
- Admission, attendance aur mobile numbers sirf teacher/principal ko dikhte hain.

## Limits
- PDF 25 MB tak. Photo apne aap chhoti ho jati hai.
- SMS/WhatsApp apne aap nahi jate; alert se "Send on WhatsApp / SMS" dabakar phone ka app khulta hai.

## GitHub aur Netlify ke baare mein (zaroor padhein)
- **GitHub par daal sakte hain**: ye folder GitHub repo mein rakhna bilkul theek hai. Wahan se hosting apne aap update ho jati hai.
- **Netlify par poora server nahi chalta.** Netlify sirf static website (`index.html`) host karta hai. Agar sirf `index.html` Netlify ya GitHub Pages par daloge, to site chalegi, par har phone ka data alag rahega (demo mode). Sabka data shared nahi hoga, aur teacher ke upload kiye notice/PDF dusre phone par nahi dikhenge.
- **Shared data ke liye**: GitHub repo ko **Railway** (ya Render, Fly.io) se jodein, jo Node.js server chalate hain.

### GitHub se Railway par (sabse aasan)
1. GitHub par naya repo banayein aur is folder ki 4 files (`index.html`, `server.js`, `package.json`, `README.md`) upload karein.
2. railway.app par login karein -> New Project -> Deploy from GitHub repo -> apna repo chunein.
3. Service ke **Variables** mein ye set karein: `ADMIN_CODE`, `TEACHER_CODE`, `DATA_DIR=/data`.
4. Service mein **Volume** jodein aur mount path `/data` rakhein (isse data restart par bhi bacha rehta hai).
5. Settings -> Networking -> Generate Domain. Wahi aapki website ka link hai.
Pricing aur free limits badalte rehte hain, plan lene se pehle unki site par dekh lein. Render par bhi aisa hi hota hai, par wahan permanent disk sirf paid plan mein milta hai.

## Free trial: 5-6 phones, ek hi Wi-Fi (sabse aasan)
1. Ek laptop/PC par Node.js (LTS) install karein (nodejs.org).
2. Zip kholkar folder mein Command Prompt kholein aur ye chalayein (Windows):
   `set ADMIN_CODE=school123`
   `set TEACHER_CODE=teacher123`
   `node server.js`
   (Mac/Linux: `ADMIN_CODE=school123 TEACHER_CODE=teacher123 node server.js`)
3. Screen par "On phones (same Wi-Fi): http://192.168.x.x:3000" jaisa link aayega. Wahi link saare phones (usi Wi-Fi par) ke Chrome mein kholein.
4. Windows firewall puche to "Allow" karein (private network).
5. Trial ke dauran laptop on rakhein aur sleep band rakhein. Data `data` folder mein rehta hai, band karke dobara chalane par bhi bachta hai.
Laptop ka hotspot on karke phones ko usse jodna bhi chalta hai.
