
import {
  Input,
  Avatar,
  Badge,
  Dropdown,
} from "antd";

import {
  SearchOutlined,
  BellOutlined,
  UserOutlined,
  DownOutlined,
} from "@ant-design/icons";

function Header() {
  const profileItems = [
    {
      key: "profile",
      label: "My Profile",
    },
    {
      key: "logout",
      label: "Logout",
    },
  ];

  return (
    <header className="header">
      <div className="header-search">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Search anything..."
          size="large"
        />
      </div>

      <div className="header-actions">
        <Badge count={3} size="small">
          <BellOutlined className="notification-icon" />
        </Badge>

        <Dropdown menu={{ items: profileItems }} trigger={["click"]}>
          <div className="user-profile">
            <Avatar icon={<UserOutlined />} />

            <div className="user-info">
              <strong>Admin User</strong>
              <span>Administrator</span>
            </div>

            <DownOutlined />
          </div>
        </Dropdown>
      </div>
    </header>
  );
}

export default Header;
