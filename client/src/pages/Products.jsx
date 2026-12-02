import { useCallback, useEffect, useState } from "react";
import {
  Card, Table, Input, Select, Switch, Button, Space, Modal, Form, InputNumber,
  Popconfirm, Drawer, Descriptions, Tag, message,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from "@ant-design/icons";
import { productsApi, categoriesApi, suppliersApi } from "../services/api";

const money = (n) => "$" + Number(n || 0).toFixed(2);

function Products() {
  // table state
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState({ field: "createdAt", order: "desc" });

  // filters
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(undefined);
  const [lowStock, setLowStock] = useState(false);

  // lists for selects
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  // modal (add / edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  // details drawer
  const [detail, setDetail] = useState(null);
  const [movementForm] = Form.useForm();

  useEffect(() => {
    Promise.all([categoriesApi.list(), suppliersApi.list()])
      .then(([c, s]) => {
        setCategories(c);
        setSuppliers(s);
      })
      .catch((e) => message.error(e.message));
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productsApi.list({
        page,
        limit: pageSize,
        q: search || undefined,
        categoryId,
        lowStock: lowStock || undefined,
        sortBy: sort.field,
        order: sort.order,
      });
      setItems(res.data);
      setTotal(res.total);
    } catch (e) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, categoryId, lowStock, sort]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleTableChange = (pagination, _filters, sorter) => {
    setPage(pagination.current);
    setPageSize(pagination.pageSize);
    setSort(
      sorter.order
        ? { field: sorter.field, order: sorter.order === "ascend" ? "asc" : "desc" }
        : { field: "createdAt", order: "desc" }
    );
  };

  // ---------- Add / Edit ----------
  const openModal = (record) => {
    setEditing(record || null);
    setModalOpen(true);
    form.resetFields();
    if (record) {
      form.setFieldsValue({
        name: record.name,
        description: record.description,
        categoryId: record.categoryId?._id,
        supplierId: record.supplierId?._id,
        price: record.price,
        minStock: record.minStock,
        tags: record.tags,
      });
    } else {
      form.setFieldsValue({ minStock: 10, quantity: 0, tags: [] });
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editing) {
        delete values.quantity; // stock is only changed through movements / orders
        await productsApi.update(editing._id, values);
        message.success("Product updated");
      } else {
        await productsApi.create(values);
        message.success("Product created");
      }
      setModalOpen(false);
      fetchProducts();
    } catch (e) {
      if (e?.errorFields) return; // form validation error: shown inside the form
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Delete ----------
  const handleDelete = async (id) => {
    try {
      await productsApi.remove(id);
      message.success("Product deleted");
      if (items.length === 1 && page > 1) setPage(page - 1);
      else fetchProducts();
    } catch (e) {
      message.error(e.message);
    }
  };

  // ---------- Details + stock movement ----------
  const openDetail = async (id) => {
    try {
      setDetail(await productsApi.get(id));
      movementForm.resetFields();
      movementForm.setFieldsValue({ type: "entry" });
    } catch (e) {
      message.error(e.message);
    }
  };

  const handleMovement = async () => {
    try {
      const values = await movementForm.validateFields();
      await productsApi.addMovement(detail._id, values);
      message.success("Movement recorded");
      setDetail(await productsApi.get(detail._id));
      movementForm.resetFields();
      movementForm.setFieldsValue({ type: "entry" });
      fetchProducts();
    } catch (e) {
      if (e?.errorFields) return;
      message.error(e.message);
    }
  };

  const columns = [
    { title: "Name", dataIndex: "name", sorter: true },
    { title: "Category", render: (_, r) => r.categoryId?.name || "-" },
    { title: "Supplier", render: (_, r) => r.supplierId?.name || "-" },
    { title: "Price", dataIndex: "price", sorter: true, render: money },
    {
      title: "Qty",
      dataIndex: "quantity",
      sorter: true,
      render: (q, r) => <Tag color={q <= r.minStock ? "red" : "green"}>{q}</Tag>,
    },
    { title: "Min", dataIndex: "minStock" },
    {
      title: "Actions",
      fixed: "right",
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => openDetail(r._id)} />
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Popconfirm title="Delete this product?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => handleDelete(r._id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const historyColumns = [
    { title: "Date", dataIndex: "date", render: (d) => new Date(d).toLocaleString() },
    { title: "Type", dataIndex: "type", render: (t) => <Tag color={t === "entry" ? "green" : "orange"}>{t}</Tag> },
    { title: "Qty", dataIndex: "quantity" },
    { title: "Reason", dataIndex: "reason" },
  ];

  return (
    <div>
      <div className="dashboard-welcome">
        <h1>Products</h1>
        <p>Manage your inventory: search, filter, add, edit and delete products.</p>
      </div>

      <Card className="dashboard-card">
        <Space wrap style={{ marginBottom: 16 }}>
          <Input.Search
            placeholder="Search by name..."
            allowClear
            style={{ width: 260 }}
            onSearch={(v) => {
              setPage(1);
              setSearch(v.trim());
            }}
          />
          <Select
            allowClear
            placeholder="All categories"
            style={{ width: 200 }}
            value={categoryId}
            onChange={(v) => {
              setPage(1);
              setCategoryId(v);
            }}
            options={categories.map((c) => ({ value: c._id, label: c.name }))}
          />
          <Space>
            <Switch
              checked={lowStock}
              onChange={(v) => {
                setPage(1);
                setLowStock(v);
              }}
            />
            Low stock only
          </Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal(null)}>
            Add Product
          </Button>
        </Space>

        <Table
          rowKey="_id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: true }}
          onChange={handleTableChange}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: (t) => `${t.toLocaleString()} products`,
          }}
        />
      </Card>

      {/* Add / Edit modal */}
      <Modal
        title={editing ? "Edit Product" : "Add Product"}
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
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="categoryId" label="Category" rules={[{ required: true, message: "Required" }]} style={{ width: 215 }}>
              <Select options={categories.map((c) => ({ value: c._id, label: c.name }))} />
            </Form.Item>
            <Form.Item name="supplierId" label="Supplier" rules={[{ required: true, message: "Required" }]} style={{ width: 215 }}>
              <Select showSearch optionFilterProp="label" options={suppliers.map((s) => ({ value: s._id, label: s.name }))} />
            </Form.Item>
          </Space>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="price" label="Price" rules={[{ required: true, message: "Required" }]}>
              <InputNumber min={0} step={0.5} style={{ width: 130 }} />
            </Form.Item>
            {!editing && (
              <Form.Item name="quantity" label="Initial quantity">
                <InputNumber min={0} precision={0} style={{ width: 130 }} />
              </Form.Item>
            )}
            <Form.Item name="minStock" label="Min stock" rules={[{ required: true, message: "Required" }]}>
              <InputNumber min={0} precision={0} style={{ width: 130 }} />
            </Form.Item>
          </Space>
          <Form.Item name="tags" label="Tags (press Enter to add)">
            <Select mode="tags" tokenSeparators={[","]} open={false} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Details drawer */}
      <Drawer title={detail?.name} width={620} open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label="Category">{detail.categoryId?.name}</Descriptions.Item>
              <Descriptions.Item label="Supplier">{detail.supplierId?.name}</Descriptions.Item>
              <Descriptions.Item label="Price">{money(detail.price)}</Descriptions.Item>
              <Descriptions.Item label="Quantity">
                <Tag color={detail.quantity <= detail.minStock ? "red" : "green"}>{detail.quantity}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Min stock">{detail.minStock}</Descriptions.Item>
              <Descriptions.Item label="Created">{new Date(detail.createdAt).toLocaleDateString()}</Descriptions.Item>
              <Descriptions.Item label="Tags" span={2}>
                {detail.tags.map((t) => <Tag key={t}>{t}</Tag>)}
              </Descriptions.Item>
              <Descriptions.Item label="Description" span={2}>{detail.description || "-"}</Descriptions.Item>
            </Descriptions>

            <h3 style={{ margin: "24px 0 12px" }}>Record a stock movement</h3>
            <Form form={movementForm} layout="inline">
              <Form.Item name="type" rules={[{ required: true }]}>
                <Select style={{ width: 100 }} options={[{ value: "entry", label: "Entry" }, { value: "exit", label: "Exit" }]} />
              </Form.Item>
              <Form.Item name="quantity" rules={[{ required: true, message: "Qty?" }]}>
                <InputNumber min={1} precision={0} placeholder="Qty" style={{ width: 90 }} />
              </Form.Item>
              <Form.Item name="reason">
                <Input placeholder="Reason" style={{ width: 150 }} />
              </Form.Item>
              <Button type="primary" onClick={handleMovement}>Add</Button>
            </Form>

            <h3 style={{ margin: "24px 0 12px" }}>Stock history (last {detail.history.length})</h3>
            <Table
              rowKey={(r, i) => i}
              columns={historyColumns}
              dataSource={[...detail.history].reverse()}
              size="small"
              pagination={{ pageSize: 8 }}
            />
          </>
        )}
      </Drawer>
    </div>
  );
}

export default Products;