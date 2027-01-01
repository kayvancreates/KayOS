<div align="center">

<img src="rootfs/www/kayos/favicon.svg" width="84" height="84" alt="لوگوی KayOS" />

# KayOS

### پنل شیشه‌ای و مدرن برای روترهای OpenWrt

[English](README.md) · **فارسی**

[![دموی زنده](https://img.shields.io/badge/Live%20Demo-Try%20Interactive%20UI-007AFF?style=for-the-badge)](https://kayvancreates.github.io/KayOS/)
[![Release](https://img.shields.io/github/v/release/kayvancreates/KayOS?style=for-the-badge&color=5856D6)](https://github.com/kayvancreates/KayOS/releases)
[![OpenWrt](https://img.shields.io/badge/OpenWrt-24.10%20%7C%2025.12%2B-34C759?style=for-the-badge)](https://openwrt.org/)

<img src="docs/assets/hero-banner.png" alt="KayOS" width="100%" />

</div>

<div dir="rtl">

کار با روتر نباید سخت باشد. KayOS روتر OpenWrt را به یک پنل ساده و سریع برای کل خانه تبدیل می‌کند: VPN، وای‌فای، مهمان‌ها و دستگاه‌ها، همه با یک لمس. مستقیم روی خود روتر اجرا می‌شود و به Node.js، Python یا Docker نیاز ندارد.

**[دموی زنده را بدون روتر امتحان کنید](https://kayvancreates.github.io/KayOS/)**

## عکس‌ها

این‌ها صفحه‌های واقعی پنل با دادهٔ نمونه‌اند.

<img src="docs/assets/screens/home.jpg" alt="صفحهٔ خانهٔ KayOS" width="100%" />

<img src="docs/assets/screens/devices.jpg" alt="صفحهٔ دستگاه‌ها" width="100%" />

<img src="docs/assets/screens/vpn.jpg" alt="صفحهٔ VPN" width="100%" />

<img src="docs/assets/screens/mobile.jpg" alt="KayOS روی موبایل" width="100%" />

<img src="docs/assets/screens/languages.jpg" alt="KayOS به زبان‌های دیگر" width="100%" />

## امکانات

- **سه نوع VPN در یک صفحه:** OpenVPN و WireGuard و V2Ray (لینک‌های VLESS، VMess، Trojan، Shadowsocks و Hysteria2 و لینک اشتراک).
- **سایت‌های ایرانی بدون VPN:** بانک‌ها، اسنپ، دیجی‌کالا و بقیهٔ سایت‌های داخلی مستقیم باز می‌شوند و باقی ترافیک از VPN می‌رود. با Kill Switch روشن هم کار می‌کند.
- **DNS هوشمند:** شکن، الکترو، ۴۰۳، رادار، Cloudflare، Google، Quad9 یا DNS دلخواه، برای کل خانه.
- **کنترل هر دستگاه:** برای هر دستگاه انتخاب کنید با VPN باشد، مستقیم باشد یا اینترنتش قطع شود. تایمر، برنامهٔ هفتگی و مصرف روزانه هم دارد.
- **وای‌فای مهمان جدا:** مهمان فقط اینترنت دارد و به روتر و دستگاه‌های خانه دسترسی ندارد.
- **QR وای‌فای:** مهمان کد را اسکن می‌کند و وصل می‌شود؛ لازم نیست رمز را تایپ کند.
- **حساب کاربر عادی:** خانواده وضعیت اینترنت و ویجت‌ها را می‌بیند، ولی به تنظیمات روتر دسترسی ندارد.
- **ورود ماندگار:** روی دستگاه‌های خودتان تا ۱۴ روز رمز نمی‌خواهد. خود رمز جایی ذخیره نمی‌شود.
- **صفحهٔ خانهٔ قابل تغییر:** ساعت و تقویم شمسی، آب‌وهوا، قیمت دلار و طلا و رمزارز، و ویجت‌های دیگر.
- **نصب روی گوشی:** با «Add to Home Screen» مثل یک اپ باز می‌شود.
- **۹ زبان:** فارسی، انگلیسی، عربی، آلمانی، اسپانیایی، فرانسوی، روسی، ترکی و چینی.

پنل اصلی OpenWrt هم سر جایش می‌ماند و از بخش **Advanced KayOS** باز می‌شود.

## نصب

روتر باید OpenWrt نسخهٔ 24.10 یا 25.12 به بالا داشته باشد. با SSH وارد روتر شوید و این دستور را بزنید:

</div>

```sh
sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/install.sh)"
```

<div dir="rtl">

بعد آدرس `http://192.168.1.1` یا آی‌پی روتر خودتان را باز کنید. اگر بستهٔ `umdns` نصب باشد، `http://kayos.local` هم کار می‌کند.

فقط بستهٔ VPNهایی را که لازم دارید نصب کنید:

</div>

```sh
# OpenWrt 25.12+
apk update
apk add umdns openvpn-openssl wireguard-tools sing-box etherwake

# OpenWrt 24.10
opkg update
opkg install umdns openvpn-openssl wireguard-tools sing-box etherwake
```

<div dir="rtl">

## حذف

این دستور KayOS را حذف می‌کند و پنل اصلی OpenWrt را برمی‌گرداند. پروفایل‌های VPN شما در `/etc/kayos/` می‌مانند.

</div>

```sh
sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/uninstall.sh)"
```

<div dir="rtl">

## مشارکت و گزارش مشکل

مشکل یا پیشنهادتان را در [Issues](https://github.com/kayvancreates/KayOS/issues) بنویسید، یا از دکمهٔ «گزارش باگ» پایین پنل استفاده کنید. ترجمهٔ زبان‌های عربی، آلمانی، اسپانیایی، فرانسوی، روسی، ترکی و چینی با هوش مصنوعی انجام شده است و اصلاح آن‌ها کمک بزرگی است؛ روش کار در [CONTRIBUTING.md](CONTRIBUTING.md) آمده است.

## حمایت از KayOS

KayOS رایگان است. اگر به کارتان آمد، می‌توانید [با ارز دیجیتال از آن حمایت کنید](https://kayvancreates.github.io/KayOS/#donate): USDT، TRX، BNB، BTC یا ETH. ستاره دادن در GitHub هم کمک می‌کند.

جزئیات فنی و معماری در [README انگلیسی](README.md) است.

</div>

<div align="center">

Made with ❤️ by **[@Kayvancreates](https://github.com/Kayvancreates)** · [MIT License](LICENSE)

</div>
