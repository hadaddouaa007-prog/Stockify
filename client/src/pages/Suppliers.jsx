import { useCallback, useEffect, useState } from "react";
import { Card, Table, Button, Space, Modal, Form, Input, Popconfirm, Drawer, Tag, message } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { suppliersApi } from "../services/api";

const money = (n) => "$" + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
const statusColor = { pending: "orange", received: "green", cancelled: "red" };

function Suppliers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const [drawerSupplier, setDrawerSupplier] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await suppliersApi.list());
    } catch (e) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (record) => {
    setEditing(record || null);
    setModalOpen(true);
    form.resetFields();
    if (record) form.setFieldsValue(record);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editing) {
        await suppliersApi.update(editing._id, values);
        message.success("Supplier updated");
      } else {
        await suppliersApi.create(values);
        message.success("Supplier created");
      }
      setModalOpen(false);
      load();
    } catch (e) {
      if (e?.errorFields) return;
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await suppliersApi.remove(id);
      message.success("Supplier deleted");
      load();
    } catch (e) {
      message.error(e.message); // e.g. "supplier is linked to products or orders"
    }
  };

  const openOrders = async (supplier) => {
    setDrawerSupplier(supplier);
    setOrders([]);
    setOrdersLoading(true);
    try {
      setOrders(await suppliersApi.orders(supplier._id));
    } catch (e) {
      message.error(e.message);
    } finally {
      setOrdersLoading(false);
    }
  };

  const filtered = items.filter((s) => {
    const q = search.toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });

  const columns = [
    { title: "Name", dataIndex: "name", sorter: (a, b) => a.name.localeCompare(b.name) },
    { title: "Email", dataIndex: "email" },
    { title: "Phone", dataIndex: "phone" },
    { title: "Address", dataIndex: "address" },
    {
      title: "Actions",
      fixed: "right",
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<ShoppingCartOutlined />} onClick={() => openOrders(r)}>Orders</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Popconfirm title="Delete this supplier?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => handleDelete(r._id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const orderColumns = [
    { title: "Date", dataIndex: "orderDate", render: (d) => new Date(d).toLocaleDateString() },
    { title: "Items", render: (_, o) => o.products.length },
    { title: "Total", dataIndex: "totalAmount", render: money },
    { title: "Status", dataIndex: "status", render: (s) => <Tag color={statusColor[s]}>{s}</Tag> },
  ];

  return (
    <div>
      <div className="dashboard-welcome">
        <h1>Suppliers</h1>
        <p>Manage your suppliers and review their orders.</p>
      </div>

      <Card className="dashboard-card">
        <Space style={{ marginBottom: 16 }}>
          <Input.Search placeholder="Search name or email..." allowClear style={{ width: 280 }} onChange={(e) => setSearch(e.target.value)} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal(null)}>Add Supplier</Button>
        </Space>
        <Table rowKey="_id" columns={columns} dataSource={filtered} loading={loading} scroll={{ x: true }} pagination={{ pageSize: 10 }} />
      </Card>

      <Modal
        title={editing ? "Edit Supplier" : "Add Supplier"}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        confirmLoading={saving}
        okText={editing ? "Save" : "Create"}
        forceRender
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Name" rules={[{ required: true, message: "Name is required" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email", message: "Valid email required" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Phone"><Input /></Form.Item>
          <Form.Item name="address" label="Address"><Input /></Form.Item>
        </Form>
      </Modal>

      <Drawer title={`Orders: ${drawerSupplier?.name || ""}`} width={640} open={!!drawerSupplier} onClose={() => setDrawerSupplier(null)}>
        <Table
          rowKey="_id"
          columns={orderColumns}
          dataSource={orders}
          loading={ordersLoading}
          size="small"
          pagination={{ pageSize: 8 }}
          expandable={{
            expandedRowRender: (o) => (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {o.products.map((it, i) => (
                  <li key={i}>
                    {it.productId?.name || "(deleted product)"}: {it.quantity} × ${it.unitPrice}
                  </li>
                ))}
              </ul>
            ),
          }}
        />
        <p style={{ marginTop: 12, color: "#8994a8" }}>Showing the 50 most recent orders.</p>
      </Drawer>
    </div>
  );
}

export default Suppliers;