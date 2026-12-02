import { useCallback, useEffect, useState } from "react";
import { Card, Table, Select, Button, Space, Modal, Popconfirm, Tag, InputNumber, message } from "antd";
import { PlusOutlined, CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { ordersApi, suppliersApi, productsApi } from "../services/api";

const money = (n) =>
  "$" + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n) => Math.round(n * 100) / 100;
const statusColor = { pending: "orange", received: "green", cancelled: "red" };

function Orders() {
  // list state
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [status, setStatus] = useState(undefined);
  const [supplierFilter, setSupplierFilter] = useState(undefined);
  const [suppliers, setSuppliers] = useState([]);

  // create-order modal state
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(undefined);
  const [items, setItems] = useState([]);
  const [productOptions, setProductOptions] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    suppliersApi.list().then(setSuppliers).catch((e) => message.error(e.message));
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ordersApi.list({ page, limit: pageSize, status, supplierId: supplierFilter });
      setOrders(res.data);
      setTotal(res.total);
    } catch (e) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, status, supplierFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Search the selected supplier's products (debounced)
  useEffect(() => {
    if (!supplierId) {
      setProductOptions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await productsApi.list({
          supplierId,
          q: productSearch || undefined,
          limit: 20,
          sortBy: "name",
          order: "asc",
        });
        setProductOptions(res.data);
      } catch (e) {
        message.error(e.message);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [supplierId, productSearch]);

  // ---------- Create order ----------
  const openModal = () => {
    setSupplierId(undefined);
    setItems([]);
    setProductSearch("");
    setOpen(true);
  };

  const handleSupplierChange = (id) => {
    setSupplierId(id);
    setItems([]); // products must belong to the selected supplier
    setProductSearch("");
  };

  const addItem = (productId) => {
    if (items.some((it) => it.productId === productId)) {
      message.warning("Product already in the order");
      return;
    }
    const p = productOptions.find((o) => o._id === productId);
    setItems([
      ...items,
      { productId: p._id, name: p.name, quantity: 10, unitPrice: round2(p.price * 0.7) },
    ]);
  };

  const updateItem = (productId, field, value) =>
    setItems(items.map((it) => (it.productId === productId ? { ...it, [field]: value } : it)));

  const removeItem = (productId) => setItems(items.filter((it) => it.productId !== productId));

  const orderTotal = round2(items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0));

  const handleCreate = async () => {
    if (!supplierId) return message.warning("Select a supplier");
    if (items.length === 0) return message.warning("Add at least one product");
    setSaving(true);
    try {
      await ordersApi.create({
        supplierId,
        products: items.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice })),
      });
      message.success("Order created (status: pending)");
      setOpen(false);
      setPage(1);
      fetchOrders();
    } catch (e) {
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Receive / Cancel ----------
  const changeStatus = async (id, newStatus) => {
    try {
      await ordersApi.update(id, { status: newStatus });
      message.success(newStatus === "received" ? "Order received: stock updated" : "Order cancelled");
    } catch (e) {
      message.error(e.message); // e.g. "Order is already received"
    }
    fetchOrders();
  };

  const columns = [
    { title: "Order", dataIndex: "_id", render: (id) => <code>#{id.slice(-6)}</code> },
    { title: "Supplier", render: (_, o) => o.supplierId?.name || "-" },
    { title: "Date", dataIndex: "orderDate", render: (d) => new Date(d).toLocaleDateString() },
    { title: "Items", render: (_, o) => o.products.length },
    { title: "Total", dataIndex: "totalAmount", render: money },
    { title: "Status", dataIndex: "status", render: (s) => <Tag color={statusColor[s]}>{s}</Tag> },
    {
      title: "Actions",
      render: (_, o) =>
        o.status === "pending" ? (
          <Space>
            <Popconfirm
              title="Receive this order? Stock will be increased."
              okText="Receive"
              onConfirm={() => changeStatus(o._id, "received")}
            >
              <Button size="small" type="primary" icon={<CheckOutlined />}>Receive</Button>
            </Popconfirm>
            <Popconfirm
              title="Cancel this order?"
              okText="Cancel order"
              okButtonProps={{ danger: true }}
              onConfirm={() => changeStatus(o._id, "cancelled")}
            >
              <Button size="small" danger icon={<CloseOutlined />}>Cancel</Button>
            </Popconfirm>
          </Space>
        ) : (
          "-"
        ),
    },
  ];

  const itemColumns = [
    { title: "Product", dataIndex: "name" },
    {
      title: "Quantity",
      dataIndex: "quantity",
      width: 110,
      render: (q, it) => (
        <InputNumber min={1} precision={0} value={q} onChange={(v) => updateItem(it.productId, "quantity", v ?? 1)} style={{ width: 90 }} />
      ),
    },
    {
      title: "Unit price",
      dataIndex: "unitPrice",
      width: 120,
      render: (p, it) => (
        <InputNumber min={0} step={0.1} precision={2} value={p} onChange={(v) => updateItem(it.productId, "unitPrice", v ?? 0)} style={{ width: 100 }} />
      ),
    },
    { title: "Subtotal", width: 110, render: (_, it) => money(it.quantity * it.unitPrice) },
    {
      title: "",
      width: 50,
      render: (_, it) => <Button size="small" danger icon={<CloseOutlined />} onClick={() => removeItem(it.productId)} />,
    },
  ];

  return (
    <div>
      <div className="dashboard-welcome">
        <h1>Orders</h1>
        <p>Create supply orders, then receive them to update your stock.</p>
      </div>

      <Card className="dashboard-card">
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            allowClear
            placeholder="All statuses"
            style={{ width: 160 }}
            value={status}
            onChange={(v) => { setPage(1); setStatus(v); }}
            options={["pending", "received", "cancelled"].map((s) => ({ value: s, label: s }))}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="All suppliers"
            style={{ width: 240 }}
            value={supplierFilter}
            onChange={(v) => { setPage(1); setSupplierFilter(v); }}
            options={suppliers.map((s) => ({ value: s._id, label: s.name }))}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openModal}>New Order</Button>
        </Space>

        <Table
          rowKey="_id"
          columns={columns}
          dataSource={orders}
          loading={loading}
          scroll={{ x: true }}
          onChange={(p) => { setPage(p.current); setPageSize(p.pageSize); }}
          pagination={{ current: page, pageSize, total, showSizeChanger: true, showTotal: (t) => `${t.toLocaleString()} orders` }}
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
      </Card>

      <Modal
        title="New Supply Order"
        open={open}
        onOk={handleCreate}
        onCancel={() => setOpen(false)}
        confirmLoading={saving}
        okText="Create order"
        width={780}
        destroyOnClose
      >
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          <div>
            <p style={{ marginBottom: 6 }}>1. Supplier</p>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select a supplier"
              style={{ width: "100%" }}
              value={supplierId}
              onChange={handleSupplierChange}
              options={suppliers.map((s) => ({ value: s._id, label: s.name }))}
            />
          </div>

          <div>
            <p style={{ marginBottom: 6 }}>2. Add products from this supplier</p>
            <Select
              showSearch
              filterOption={false}
              disabled={!supplierId}
              placeholder={supplierId ? "Type to search products..." : "Select a supplier first"}
              style={{ width: "100%" }}
              value={null}
              onSearch={setProductSearch}
              onSelect={addItem}
              options={productOptions.map((p) => ({ value: p._id, label: `${p.name} ($${p.price})` }))}
            />
          </div>

          <Table
            rowKey="productId"
            columns={itemColumns}
            dataSource={items}
            pagination={false}
            size="small"
            locale={{ emptyText: "No products added yet" }}
          />

          <div style={{ textAlign: "right", fontSize: 18 }}>
            Total: <strong>{money(orderTotal)}</strong>
          </div>
        </Space>
      </Modal>
    </div>
  );
}

export default Orders;