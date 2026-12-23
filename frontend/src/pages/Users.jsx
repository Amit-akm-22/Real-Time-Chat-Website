import { AppLayout } from '../components/layout/AppLayout.jsx';
import { UserDirectory } from '../components/users/UserDirectory.jsx';
import './Dashboard.css';

export const Users = () => {
  return (
    <AppLayout>
      <div className="card" style={{ padding: 20 }}>
        <UserDirectory />
      </div>
    </AppLayout>
  );
};

export default Users;
