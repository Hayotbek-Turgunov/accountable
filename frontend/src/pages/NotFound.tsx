import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="panel">
        <div className="empty-state">
          <p>There's nothing at this address.</p>
          <Link to="/" className="btn">
            Go to the dashboard
          </Link>
        </div>
      </div>
    </>
  );
}
