# Telegram Movie Bot (Node.js)

Bu loyiha Node.js va Telegraf asosida yozilgan kino/serial botidir.

## Ichidagi asosiy imkoniyatlar

- `/start` bosilganda foydalanuvchini ro'yxatga oladi
- Majburiy obuna (`required channels`) tekshiruvi
- Inline menyu:
  - Kino qidirish
  - Top filmlar
  - Seriallar
  - Yangi qo'shilganlar
  - Janrlar
- Kino va seriallarni bot ichidan yuklash
- Admin panel:
  - Kanal qo'shish / o'chirish
  - Kino qo'shish
  - Serial qo'shish
  - Kontentni kanalga post qilish
  - Bot adminlarini qo'shish / o'chirish
  - Statistika ko'rish
- Kanal postida inline tugma orqali foydalanuvchiga fayl yuborish
- Yuklab olishlar soni hisoblanadi

## Muhim talablar

1. Bot qo'shiladigan kanal(lar)ga **admin** bo'lishi kerak.
2. Majburiy obuna ishlashi uchun bot kanalga admin bo'lishi tavsiya etiladi.
3. Agar kanal private bo'lsa, bot invite link yaratishi uchun ham admin huquqi kerak bo'ladi.

## O'rnatish

```bash
npm install
cp .env.example .env
```

`.env` faylni to'ldiring:

```env
BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
OWNER_ID=123456789
BOT_USERNAME=your_bot_username
OWNER_ONLY_ADMIN_MANAGEMENT=true
LOG_CHAT_ID=
```

## Ishga tushirish

```bash
npm start
```

## Birinchi sozlash

1. `@BotFather` orqali bot oching va token oling.
2. Botni kerakli kanal(lar)ga admin qiling.
3. `.env` ichida `OWNER_ID` ga o'zingizning Telegram ID'ingizni yozing.
4. Botga `/start` yuboring.
5. `/panel` orqali admin panelga kiring.
6. `Kanallar` bo'limidan required kanal(lar)ni qo'shing.
7. `Kino qo'shish` yoki `Serial qo'shish` orqali kontent kiriting.

## Admin qo'shish

Owner `/panel` -> `Adminlar` -> `Admin qo'shish` orqali:
- user ID yuborishi mumkin
- yoki admin qilinadigan user xabarini botga **forward** qilishi mumkin

## Kanal qo'shish

`/panel` -> `Kanallar` -> `Kanal qo'shish`

Quyidagilardan birini yuboring:
- `@channelusername`
- `-100...` formatdagi kanal ID

Bot kanal ma'lumotlarini olib saqlaydi. Agar kanal public bo'lsa `https://t.me/...` link ishlatiladi. Agar private bo'lsa va botga huquq berilgan bo'lsa, invite link export qilinadi.

## Kontent qo'shish oqimi

Admin botga video yoki document yuboradi, keyin:
- sarlavha
- yil
- tavsif
- janrlar
- teglar
- davlat
- til
- top ro'yxatga qo'shish yoki qo'shmaslik
- qaysi kanal(lar)ga post qilish

## Strukturasi

```text
src/
  config.js
  index.js
  middleware/
    permissions.js
  services/
    content.service.js
    settings.service.js
    state.service.js
    store.service.js
    user.service.js
  utils/
    formatters.js
    keyboards.js

data/
  (json fayllar runtime paytida yaratiladi)
```

## Eslatma

Bu loyiha polling orqali ishlaydi. Production uchun PM2, Docker yoki server process manager bilan ishga tushirish tavsiya etiladi.
