import { useCallback, useEffect, useState } from "react";
import { Row, Col, Card, Table, Tag, Spin, Alert, Button, message } from "antd";
import {
  AppstoreOutlined, TagsOutlined, TeamOutlined, WarningOutlined,
  DollarOutlined, ClockCircleOutlined,
} from "@ant-design/icons";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import StatCard from "../components/StatCard";
import { statsApi, ordersApi } from "../services/api";

const compact = (n) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);
const money = (n) => "$" + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
const num = (n) => Number(n || 0).toLocaleString();
const statusColor = { pending: "orange", received: "green", cancelled: "red" };

const orderColumns = [
  { title: "Supplier", render: (_, o) => o.supplierId?.name || "-" },
  { title: "Date", dataIndex: "orderDate", render: (d) => new Date(d).toLocaleDateString() },
  { title: "Total", dataIndex: "totalAmount", render: money },
  { title: "Status", dataIndex: "status", render: (s) => <Tag color={statusColor[s]}>{s}</Tag> },
];

const lowStockColumns = [
  { title: "Product", dataIndex: "name" },
  { title: "Category", dataIndex: "category" },
  { title: "Qty", dataIndex: "quantity", render: (q) => <strong style={{ color: "#dc2626" }}>{q}</strong> },
  { title: "Min", dataIndex: "minStock" },
];

function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [overview, monthly, categories, lowStock, orders] = await Promise.all([
        statsApi.overview(),
        statsApi.monthlyOrders(),
        statsApi.categories(),
        statsApi.lowStock(5),
        ordersApi.list({ limit: 5 }),
      ]);
      setData({ overview, monthly: monthly.slice(-12), categories, lowStock, orders: orders.data });
    } catch (err) {
      setError(err.message);
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "80px auto" }} />;
  if (error)
    return (
      <Alert
        type="error"
        showIcon
        message="Could not load the dashboard"
        description={error}
        action={<Button onClick={load}>Retry</Button>}
      />
    );

  const { overview, monthly, categories, lowStock, orders } = data;

  return (
    <div className="dashboard">
      <div className="dashboard-welcome">
        <h1>Dashboard</h1>
        <p>Welcome back! Here's your inventory overview.</p>
      </div>

      <Row gutter={[20, 20]}>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Total Products" value={num(overview.totalProducts)} icon={<AppstoreOutlined />} color="#e6f0ff" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Categories" value={num(overview.totalCategories)} icon={<TagsOutlined />} color="#f0eaff" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Suppliers" value={num(overview.totalSuppliers)} icon={<TeamOutlined />} color="#e5f9ef" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Inventory Value" value={"$" + compact(overview.inventoryValue)} icon={<DollarOutlined />} color="#fff7db" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Low Stock Items" value={num(overview.lowStockCount)} icon={<WarningOutlined />} color="#fff0e6" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <StatCard title="Pending Orders" value={num(overview.orders.pending)} icon={<ClockCircleOutlined />} color="#e6f7fb" />
        </Col>
      </Row>

      <Row gutter={[20, 20]} className="dashboard-charts">
        <Col xs={24} lg={16}>
          <Card title="Monthly Orders (last 12 months)" className="dashboard-card">
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="orderCount" name="Orders" fill="#3978f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Inventory Summary" className="dashboard-card">
            <div className="summary-item"><span>Total Units in Stock</span><strong>{num(overview.totalUnits)}</strong></div>
            <div className="summary-item"><span>Inventory Value</span><strong>{money(overview.inventoryValue)}</strong></div>
            <div className="summary-item"><span>Out of Stock</span><strong>{num(overview.outOfStockCount)}</strong></div>
            <div className="summary-item"><span>Orders Received</span><strong>{num(overview.orders.received)}</strong></div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[20, 20]} className="dashboard-charts">
        <Col xs={24} lg={12}>
          <Card title="Products by Category" className="dashboard-card">
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={categories} layout="vertical" margin={{ left: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" fontSize={12} />
                  <YAxis type="category" dataKey="name" width={120} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="productCount" name="Products" fill="#10b981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title={`Most Critical Low Stock (${num(lowStock.total)} total)`} className="dashboard-card">
            <Table rowKey="_id" columns={lowStockColumns} dataSource={lowStock.data} pagination={false} size="middle" scroll={{ x: true }} />
          </Card>
        </Col>
      </Row>

      <Card title="Recent Orders" className="dashboard-card">
        <Table rowKey="_id" columns={orderColumns} dataSource={orders} pagination={false} scroll={{ x: true }} />
      </Card>
    </div>
  );
}

export default Dashboard;