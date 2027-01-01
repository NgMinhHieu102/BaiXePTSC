# PTSC M&C Yard - Motorbike Parking Layout

**PetroVietnam Technical Services Corporation (PTSC)**  
**Maintenance & Construction Yard**

Công cụ thiết kế và quản lý bãi đỗ xe máy với khả năng hiển thị 2D/3D, xuất file và in ấn.

## 📋 Thông tin dự án

### Bãi 1
- **Diện tích**: 1.524 m²
- **Sức chứa**: 850 xe máy
- **Đặc điểm**: Ranh đa giác với góc vát, cổng chính trên cạnh vát

### Bãi 2
- **Diện tích**: 1.700 m²
- **Sức chứa**: 1.200 xe máy
- **Đặc điểm**: Bố cục tối ưu với mái che

### Tổng thể
- **Tổng diện tích**: 3.224 m²
- **Tổng sức chứa**: 2.050 xe máy

## 🚀 Tính năng

### Xem và điều chỉnh
- ✅ Mặt bằng 2D với khả năng zoom/pan
- ✅ Phối cảnh 3D với nhiều góc nhìn
- ✅ Chỉnh sửa tham số bố cục (Bãi 1)
- ✅ Bảng kiểm đếm chi tiết từng hàng
- ✅ Kiểm tra hình học tự động

### Xuất file
- 📄 Xuất SVG (vector graphics)
- 🖼️ Xuất PNG độ phân giải cao
- 🖨️ In PDF khổ A3

### Responsive
- 📱 Mobile-friendly với giao diện tối ưu
- 💻 Tablet và Desktop với đầy đủ tính năng
- 🎨 Dark/Light mode support

## 🛠️ Tech Stack

- **Framework**: Next.js 16.4.6 (React 19)
- **3D Engine**: Three.js, React Three Fiber
- **Styling**: Tailwind CSS v4
- **Language**: TypeScript
- **Icons**: Lucide React

## 📦 Cài đặt

```bash
# Clone repository
git clone https://github.com/NgMinhHieu102/BaiDau3D.git
cd BaiDau3D

# Cài đặt dependencies
npm install
# hoặc
pnpm install

# Chạy development server
npm run dev
# hoặc
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000) để xem ứng dụng.

## 🏗️ Build Production

```bash
npm run build
npm run start
```

## 📱 Giao diện

### Desktop
- Header với tab navigation
- Mặt bằng 2D: Sidebar Inspector với đầy đủ controls
- Phối cảnh 3D: Toolbar với camera presets và settings

### Mobile
- Responsive header với wrapped layout
- Icon-only buttons với tooltips
- FAB button để mở Inspector drawer
- Touch-friendly gestures

## 🎯 Cấu trúc thư mục

```
├── app/                      # Next.js App Router
│   ├── page.tsx             # Trang chủ (Bãi 1)
│   ├── bai-2-ban-ve/        # Bãi 2
│   └── tong-the-3d/         # 3D tổng thể
├── components/
│   ├── plan/                # 2D Components
│   │   ├── PlanWorkspace.tsx
│   │   ├── Inspector.tsx
│   │   └── ...
│   └── park3d/              # 3D Components
│       ├── Park3D.tsx
│       ├── Lot2Park3D.tsx
│       └── scene/
└── lib/
    └── plan/                # Business logic
        ├── types.ts
        ├── build.ts
        └── checks.ts
```

## 📝 License

Copyright © 2024 PetroVietnam Technical Services Corporation (PTSC)

## 👥 Contact

**PTSC M&C Yard**  
PetroVietnam Technical Services Corporation

---

Built with ❤️ using Next.js and Three.js
