import { Card } from "antd";

function StatCard({ title, value, icon, color }) {
  return (
    <Card className="stat-card">
      <div className="stat-content">
        <div>
          <p>{title}</p>
          <h2>{value}</h2>
        </div>

        <div
          className="stat-icon"
          style={{ background: color }}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}

export default StatCard;