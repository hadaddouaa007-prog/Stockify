
import { Layout, Menu } from "antd";
import {
  DashboardOutlined,
  AppstoreOutlined,
  TagsOutlined,
  TeamOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  DatabaseOutlined,
} from "@ant-design/icons";

import { useLocation, useNavigate } from "react-router-dom";

const { Sider } = Layout;

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    {
      key: "/",
      icon: <DashboardOutlined />,
      label: "Dashboard",
    },
    {
      key: "/products",
      icon: <AppstoreOutlined />,
      label: "Products",
    },
    {
      key: "/categories",
      icon: <TagsOutlined />,
      label: "Categories",
    },
    {
      key: "/suppliers",
      icon: <TeamOutlined />,
      label: "Suppliers",
    },
    {
      key: "/orders",
      icon: <ShoppingCartOutlined />,
      label: "Orders",
    },
    {
      key: "/movements",
      icon: <SwapOutlined />,
      label: "Stock Movements",
    },
  ];

  return (
    <Sider width={250} className="sidebar">
      <div className="sidebar-logo">
        <DatabaseOutlined />
        <span>Stockify</span>
      </div>

      <p className="sidebar-label">MAIN MENU</p>

      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[location.pathname]}
        items={menuItems}
        onClick={({ key }) => navigate(key)}
      />
    </Sider>
  );
}

export default Sidebar;
