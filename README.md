# PSD eNGINNo 3D-iAHU SMART CONTROL Ver1.1

หน้าเว็บอยู่บน GitHub Pages ส่วนฐานข้อมูลเป็น Google Sheets ใน Google Drive ของคุณ เชื่อมกันด้วย Apps Script

ค่าที่แสดงยังเป็นค่าจำลองจากแบบ AC-01 ยังไม่ได้ต่อกับ DDC หรือเซนเซอร์จริง

## ส่วนที่ 1: ฐานข้อมูลใน Drive

1. เปิด https://script.google.com ด้วยบัญชี Google ที่จะเก็บข้อมูล แล้วกด New project
2. ลบโค้ดเดิมออก วางโค้ดทั้งหมดจาก `apps-script/Code.gs` แล้วบันทึก
3. ที่ Project Settings ตั้ง Time zone เป็น Bangkok (GMT+7)
4. เลือกฟังก์ชัน `setup` แล้วกด Run หนึ่งครั้ง และอนุญาตสิทธิ์ที่ถาม ระบบจะสร้างโฟลเดอร์ `PSD eNGINNo 3D-iAHU SMART CONTROL` ใน Drive
5. กด Deploy > New deployment > Web app
   - Execute as: **Me**
   - Who has access: **Anyone** (คนที่ไม่ได้ล็อกอินในระบบจะอ่านหรือสั่งงานไม่ได้)
6. คัดลอก Web app URL ที่ลงท้ายด้วย `/exec`

## ส่วนที่ 2: หน้าเว็บบน GitHub

1. เปิด `config.js` แล้ววาง URL จากขั้นก่อนหน้า: `window.IAHU_CONFIG = { api: "https://script.google.com/macros/s/.../exec" };`
2. สร้าง repository ใหม่ แล้วอัปโหลด `index.html`, `app.js`, `model.js`, `config.js`, `logo.png`, `login.jpg` (ไม่ต้องอัปโหลดโฟลเดอร์ `apps-script`)
3. ที่ Settings > Pages เลือก Deploy from a branch > main > / (root)

## ผู้ใช้

- เข้าใช้ได้เฉพาะอีเมล `@bhirajburi.co.th` ด้วยรหัส 6 หลักที่ส่งไปทางอีเมล อยู่ในระบบได้ 12 ชั่วโมง
- Super-Admin คือ `Kittanan.O@bhirajburi.co.th` เข้าได้ทันทีหลังติดตั้ง ไม่ต้องลงทะเบียน
- เพิ่มผู้ใช้: Super-Admin เปิดหน้า **ผู้ใช้** > ลงทะเบียน > กด **อนุมัติ** ผู้ใช้สมัครเองไม่ได้
- ระงับหรือลบผู้ใช้แล้ว ผู้ใช้นั้นหลุดจากระบบทันที

| สิทธิ์ | ดูข้อมูลและโหลด CSV | สั่งงานและสำรองเอง | ตั้งค่า | จัดการผู้ใช้ |
|---|---|---|---|---|
| Viewer | ได้ | ไม่ได้ | ไม่ได้ | ไม่ได้ |
| Operator | ได้ | ได้ | ไม่ได้ | ไม่ได้ |
| Admin | ได้ | ได้ | ได้ | ไม่ได้ |
| Super-Admin | ได้ | ได้ | ได้ | ได้ |

ถ้าต้องเปลี่ยน Super-Admin หรือโดเมนอีเมล แก้ `SUPER` และ `DOMAIN` ที่ต้นไฟล์ `Code.gs` (โดเมนต้องแก้ใน `app.js` ด้วย) แล้ว Deploy เป็น New version

## ข้อมูลที่เก็บ

- `Log 2026-12` เป็นต้น: บันทึกการทำงาน แยกแท็บรายเดือน บันทึกขณะมีคนเปิดหน้าเว็บอยู่
- `Config`: การตั้งค่าและสถานะล่าสุด
- `Users`: ผู้ใช้ สิทธิ์ และสถานะการอนุมัติ
- `Audit`: ใครเข้าใช้ สั่งงาน แก้การตั้งค่า หรืออนุมัติผู้ใช้เมื่อไร
- โฟลเดอร์ `Backup CSV`: Google สำรองให้เองช่วงตีหนึ่งเมื่อครบ 7 วัน เก็บ 24 ชุดล่าสุด

ข้อมูลดิบเก็บไว้อย่างน้อย 90 วัน แล้วลบทั้งเดือนที่เก่ากว่านั้นเมื่อสำรองแล้ว เปลี่ยนจำนวนวันได้ในหน้าตั้งค่า

## เมื่อแก้ Code.gs

ใช้ Deploy > Manage deployments > แก้ไข > New version เพื่อให้ URL เดิมใช้ต่อได้ ถ้ากด New deployment จะได้ URL ใหม่ และต้องแก้ใน `config.js`
