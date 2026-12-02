import { useCallback, useEffect, useState } from "react";
import { Card, Table, Select, Space, Tag, message } from "antd";
import { movementsApi, productsApi } from "../services/api";

function StockMovements() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [type, setType] = useState(undefined);

  // product filter (remote search)
  const [productSel, setProductSel] = useState(undefined); // { value, label }
  const [productOptions, setProductOptions] = useState([]);
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await productsApi.list({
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
  }, [productSearch]);

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await movementsApi.list({
        page,
        limit: pageSize,
        type,
        productId: productSel?.value,
      });
      setRows(res.data.map((r, i) => ({ ...r, key: `${page}-${i}` })));
      setTotal(res.total);
    } catch (e) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, type, productSel]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  const columns = [
    { title: "Product", dataIndex: "productName" },
    {
      title: "Type",
      dataIndex: "type",
      render: (t) => (
        <Tag color={t === "entry" ? "green" : "orange"}>
          {t === "entry" ? "Entry" : "Exit"}
        </Tag>
      ),
    },
    { title: "Quantity", dataIndex: "quantity" },
    {
      title: "Date",
      dataIndex: "date",
      render: (d) => new Date(d).toLocaleString(),
    },
    { title: "Reason", dataIndex: "reason" },
  ];

  return (
    <div>
      <div className="dashboard-welcome">
        <h1>Stock Movements</h1>
        <p>
          History of all stock entries and exits (the 100 latest movements per
          product are kept).
        </p>
      </div>

      <Card className="dashboard-card">
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            allowClear
            placeholder="All types"
            style={{ width: 160 }}
            value={type}
            onChange={(v) => {
              setPage(1);
              setType(v);
            }}
            options={[
              { value: "entry", label: "Entries" },
              { value: "exit", label: "Exits" },
            ]}
          />
          <Select
            allowClear
            showSearch
            labelInValue
            filterOption={false}
            placeholder="Filter by product..."
            style={{ width: 300 }}
            value={productSel}
            onSearch={setProductSearch}
            onChange={(v) => {
              setPage(1);
              setProductSel(v || undefined);
            }}
            options={productOptions.map((p) => ({
              value: p._id,
              label: p.name,
            }))}
          />
        </Space>

        <Table
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ x: true }}
          onChange={(p) => {
            setPage(p.current);
            setPageSize(p.pageSize);
          }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: (t) => `${t.toLocaleString()} movements`,
          }}
        />
      </Card>
    </div>
  );
}

export default StockMovements;
