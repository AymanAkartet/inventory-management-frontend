# Inventory Management System

A full-stack inventory management application built with **React** and **Spring Boot**. It helps businesses manage products, stock movements, purchasing, sales, customers, suppliers, and operational reports through a multilingual web interface.

<p align="center">
  <a href="https://inventory-management-frontend-itgk.onrender.com/"><strong>Live Frontend Preview</strong></a>
  ·
  <a href="https://github.com/AymanAkartet/inventory-management-backend">Backend Repository</a>
  ·
  <a href="https://github.com/AymanAkartet/inventory-management-frontend">Frontend Repository</a>
</p>

> The frontend preview is hosted on Render. Full application functionality requires the backend API and PostgreSQL database to be running and correctly configured.

## Overview

The system brings core inventory workflows into one application:

- Monitor inventory levels and key stock indicators from a dashboard.
- Manage products and categories.
- Track suppliers and customers.
- Create and process purchase orders and sales.
- Record stock movements and identify low-stock items.
- Review operational and financial reports, with PDF and Excel export support.
- Manage user accounts and role-based access.
- Configure company and personal preferences.
- Switch the interface between **English, Turkish, French, and Arabic**, including right-to-left layout support for Arabic.

## Application Modules

| Module | What it covers |
| --- | --- |
| Dashboard | Inventory overview and stock indicators |
| Products & Categories | Product catalogue and category management |
| Suppliers & Customers | Business contact records |
| Purchases | Purchase workflows and receiving stock |
| Sales | Sales workflows and stock deduction |
| Stock Movements | Inventory movement tracking |
| Low Stock | Products that need replenishment |
| Reports | Inventory and business reports, PDF/Excel export |
| User Management | Account administration and roles |
| Settings | Company and personal preferences |

## Technology Stack

### Frontend
- React 19
- Vite
- React Router
- Axios
- i18next and react-i18next
- Recharts
- Lucide React

### Backend
- Java 21
- Spring Boot 4
- Spring Web MVC
- Spring Data JPA / Hibernate
- Spring Security
- Nimbus JOSE + JWT
- Jakarta Bean Validation
- PostgreSQL
- Apache POI (Excel export)
- Apache PDFBox (PDF export)
- Maven

## Architecture

The application is split into two independently maintained repositories:

```text
React Frontend
     |
     | HTTP / JSON API
     v
Spring Boot REST API
     |
     v
PostgreSQL Database
```

- Frontend repository: [inventory-management-frontend](https://github.com/AymanAkartet/inventory-management-frontend)
- Backend repository: [inventory-management-backend](https://github.com/AymanAkartet/inventory-management-backend)

## Security

The backend includes:

- Stateless authentication using signed JWT access tokens.
- Password hashing with BCrypt.
- Role-based authorization for protected API operations.
- Roles: `ADMIN`, `MANAGER`, `STOCK_KEEPER`, and `VIEWER`.
- Public self-registration disabled by default.
- Optional, environment-based initial ADMIN bootstrap.
- Configurable CORS allowed origins.
- Required external configuration for database credentials and the JWT signing secret.

User accounts and role assignment are intended to be administered by an authorized administrator. Never commit real credentials, database passwords, or JWT secrets.

## Localization

The interface currently supports:

- 🇬🇧 English
- 🇹🇷 Turkish
- 🇫🇷 French
- 🇲🇦 Arabic

Arabic includes right-to-left (RTL) presentation. Company-level language settings and personal regional preferences are supported by the backend.

## Getting Started

### 1. Clone the repositories

```bash
git clone https://github.com/AymanAkartet/inventory-management-frontend.git
git clone https://github.com/AymanAkartet/inventory-management-backend.git
```

### 2. Configure and start the backend

Requirements:
- Java 21
- PostgreSQL
- The backend's required environment variables

The backend requires these environment variables at launch:

- `SPRING_DATASOURCE_URL`
- `SPRING_DATASOURCE_USERNAME`
- `SPRING_DATASOURCE_PASSWORD`
- `APP_JWT_SECRET`

The JWT secret must be standard Base64 and decode to at least 32 bytes. The database must already have the expected schema; Hibernate is configured with `ddl-auto=validate`.

See the backend's [runtime setup guide](https://github.com/AymanAkartet/inventory-management-backend/blob/main/docs/backend-runtime-setup.md) for safe configuration instructions, database role requirements, and optional administrator bootstrap.

Start the backend from its directory:

**Windows PowerShell**
```powershell
.\mvnw.cmd spring-boot:run
```

**macOS / Linux**
```bash
./mvnw spring-boot:run
```

### 3. Configure and start the frontend

From the frontend directory:

```bash
npm install
```

Set the API base URL in a local `.env` file (the repository includes `.env.example`):

```env
VITE_API_BASE_URL=http://localhost:8080
```

Start the development server:

```bash
npm run dev
```

Vite will print the local frontend URL in the terminal.

## Useful Commands

Run these from the frontend directory:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the frontend test suite |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

Run backend tests from the backend directory:

**Windows:** `.\mvnw.cmd test`  
**macOS / Linux:** `./mvnw test`

## Configuration Notes

- The backend does not automatically load a local `.env` file. Supply required variables through the process environment, IDE run configuration, or an approved secret manager.
- Keep real secrets out of Git and frontend environment variables.
- Keep `APP_SECURITY_REGISTRATION_ENABLED=false` unless public registration is explicitly required.
- Configure `APP_CORS_ALLOWED_ORIGINS` to include the frontend origin used by your deployment.
- Database migrations, grants, backups, and schema changes should be handled through the documented DBA procedure, not by changing the runtime Hibernate setting.

## Project Repositories

- **Frontend:** https://github.com/AymanAkartet/inventory-management-frontend
- **Backend:** https://github.com/AymanAkartet/inventory-management-backend

## Author

**Ayman Akartet**  
Computer Engineering Student

- GitHub: [@AymanAkartet](https://github.com/AymanAkartet)
- LinkedIn: [Ayman Akartet](https://www.linkedin.com/in/ayman-akartet-97a5b8429/)

---

If you find this project useful, feel free to explore the repositories and follow its development.
