# Stockify – Inventory Management System

A full-stack inventory management application built with the MERN stack. Stockify helps businesses manage products, categories, suppliers, purchase orders, and stock movements through a centralized dashboard.

## Project Overview

Stockify is a web application designed to simplify inventory management. It provides tools to monitor stock levels, organize products, manage suppliers, process orders, and track inventory movements.

The project focuses on using MongoDB for data modeling, database queries, and aggregation pipelines, with a React frontend and an Express REST API.

## Main Features

- **Dashboard:** Overview of inventory statistics and key indicators.
- **Product Management:** Create, view, update, search, and delete products.
- **Category Management:** Organize products by category.
- **Supplier Management:** Manage supplier information.
- **Order Management:** Create and track purchase orders.
- **Stock Movements:** Track stock entries and exits.
- **Statistics:** Display inventory indicators and analytical results.

## Technologies Used

| Technology | Purpose |
|---|---|
| MongoDB | NoSQL database |
| Mongoose | MongoDB object modeling |
| Express.js | Backend REST API |
| React.js | Frontend user interface |
| Node.js | JavaScript runtime |
| [Add actual UI/chart libraries] | Interface and data visualization |

## Project Structure

```text
Stockify/
├── client/
│   └── React frontend
├── server/
│   └── Express backend
├── README.md
└── .gitignore
```

## Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB running locally or a MongoDB Atlas database
- Git

### 1. Clone the repository

```bash
git clone [YOUR_GITHUB_REPOSITORY_URL]
cd Stockify
```

### 2. Configure the backend

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
```

Start the backend:

```bash
npm run dev
```

Use the actual start command defined in `server/package.json` if it differs.

### 3. Configure the frontend

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL displayed by Vite in your terminal, usually:

```text
http://localhost:5173
```

## API Routes

The backend exposes REST API endpoints for managing inventory data.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/products` | Retrieve products |
| POST | `/api/products` | Create a product |
| GET | `/api/products/:id` | Retrieve one product |
| PUT | `/api/products/:id` | Update a product |
| DELETE | `/api/products/:id` | Delete a product |
| GET | `/api/products/search` | Search products |
| [Method] | [Statistics endpoint] | [Description] |
| [Method] | [Other endpoint] | [Description] |

*Replace this table with the exact routes implemented in the project.*

## MongoDB and Data Analysis

MongoDB is the core database of Stockify. The project uses MongoDB collections to organize inventory information and supports database operations such as:

- CRUD operations.
- Filtering and searching.
- Relationships between collections.
- Aggregation pipelines for statistics and analysis.

The aggregation results are exposed through the backend API and displayed in the React interface.

## Team

- **Project:** Stockify
- **Course:** Advanced Databases
- **Academic Year:** 2026–2027
- **Developers:** [Your names]

## License

This project was developed for academic purposes.