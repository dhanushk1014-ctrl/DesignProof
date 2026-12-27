import { Link, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Empty } from "./components/ui";
import { AppLayout } from "./layouts/AppLayout";
import { Approvals } from "./pages/Approvals";
import { Clients } from "./pages/Clients";
import { Dashboard } from "./pages/Dashboard";
import { Designs } from "./pages/Designs";
import { Login } from "./pages/Login";
import { Notifications } from "./pages/Notifications";
import { Profile } from "./pages/Profile";
import { ProjectDetail } from "./pages/ProjectDetail";
import { Projects } from "./pages/Projects";
import { Reports } from "./pages/Reports";
import { Review } from "./pages/Review";
import { Revisions } from "./pages/Revisions";
import { Users } from "./pages/Users";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
            <Route path="clients" element={<Clients />} />
            <Route path="users" element={<Users />} />
          </Route>
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="designs" element={<Designs />} />
          <Route path="designs/:id" element={<Review />} />
          <Route path="revisions" element={<Revisions />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="reports" element={<Reports />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<div className="card"><Empty title="Page not found" /><p className="pb-6 text-center"><Link className="link" to="/">Back to the dashboard</Link></p></div>} />
        </Route>
      </Route>
    </Routes>
  );
}
