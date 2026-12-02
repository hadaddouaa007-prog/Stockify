import { useCallback, useEffect, useState } from "react";
import { Card, Table, Button, Space, Modal, Form, Input, Tag, message } from "antd";
import { PlusOutlined, EditOutlined } from "@ant-design/icons";
import { categoriesApi, statsApi } from "../services/api";

const money = (n) => "$" + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

function Categories() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [categories, stats] = await Promise.all([categoriesApi.list(), statsApi.categories()]);
      const byId = new Map(stats.map((s) => [s._id, s]));
      setRows(
        categories.map((c) => ({
          ...c,
          productCount: byId.get(c._id)?.productCount || 0,
          totalValue: byId.get(c._id)?.totalValue || 0,
          lowStockCount: byId.get(c._id)?.lowStockCount || 0,
        }))
      );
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
    if (record) form.setFieldsValue({ name: record.name, description: record.description });
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editing) {
        await categoriesApi.update(editing._id, values);
        message.success("Category updated");
      } else {
        await categoriesApi.create(values);
        message.success("Category created");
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

  const columns = [
    { title: "Name", dataIndex: "name", sorter: (a, b) => a.name.localeCompare(b.name) },
    { title: "Description", dataIndex: "description" },
    { title: "Products", dataIndex: "productCount", sorter: (a, b) => a.productCount - b.productCount, render: (n) => n.toLocaleString() },
    { title: "Stock value", dataIndex: "totalValue", sorter: (a, b) => a.totalValue - b.totalValue, render: money },
    {
      title: "Low stock",
      dataIndex: "lowStockCount",
      render: (n) => <Tag color={n > 0 ? "orange" : "green"}>{n}</Tag>,
    },
    {
      title: "Actions",
      render: (_, r) => <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)} />,
    },
  ];

  return (
    <div>
      <div className="dashboard-welcome">
        <h1>Categories</h1>
        <p>Organize your products. Product counts come from a MongoDB aggregation.</p>
      </div>

      <Card
        className="dashboard-card"
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openModal(null)}>Add Category</Button>}
      >
        <Table rowKey="_id" columns={columns} dataSource={rows} loading={loading} pagination={false} scroll={{ x: true }} />
      </Card>

      <Modal
        title={editing ? "Edit Category" : "Add Category"}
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
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default Categories;