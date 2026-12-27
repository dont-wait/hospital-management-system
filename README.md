[![Deploy Hospital API to Azure](https://github.com/dont-wait/hospital-management-system/actions/workflows/deploy-backend.yml/badge.svg)](https://github.com/dont-wait/hospital-management-system/actions/workflows/deploy-backend.yml)
# 🏥 Hospital Management System

Hệ thống quản lý bệnh viện được xây dựng với .NET 8 và Next.js.

## 🚀 Cách chạy dự án với Docker

Xem [deploy.md](./deploy.md) để cấu hình `.env`, mạng với service xếp lịch cổng `8000`, khởi động Compose và thêm hostname vào Cloudflare Tunnel.

Frontend chỉ được publish trên loopback VPS tại `http://127.0.0.1:3003`. Backend, SQL Server và Redis dùng mạng Docker nội bộ; không truy cập qua port của VPS.

## 🛠️ Tech Stack

### Backend
- .NET 8.0
- SQL Server 2022
- Redis Cache
- Entity Framework Core
- JWT Authentication

### Frontend
- Next.js 16
- TypeScript
- Tailwind CSS
- React Hook Form
- Axios

## 📁 Cấu trúc dự án

```
hospital-management-system/
├── client/              # Frontend (Next.js)
│   ├── Dockerfile
│   ├── .dockerignore
│   └── src/
├── server/              # Backend (.NET)
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── docker-compose.yml  # DB + Redis local
│   ├── WebApi/
│   ├── Application/
│   ├── Domain/
│   └── Infrastructure/
├── docker-compose.yml   # Full stack
├── .env.example        # Environment template
└── deploy.md           # Hướng dẫn deploy trên VPS
```

## 📦 Files cần thiết để chạy Docker

- `docker-compose.yml` - Cấu hình toàn bộ hệ thống
- `.env` - Biến môi trường (copy từ .env.example)
- `client/Dockerfile` - Build Frontend
- `client/.dockerignore` - Loại trừ files không cần
- `server/Dockerfile` - Build Backend
- `server/.dockerignore` - Loại trừ files không cần

## 📞 Yêu cầu hệ thống

- Docker Desktop >= 20.10
- RAM tối thiểu: 4GB
- Dung lượng: 10GB

## 📄 License

MIT License
