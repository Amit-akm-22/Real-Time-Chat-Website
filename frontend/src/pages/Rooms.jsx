import { AppLayout } from '../components/layout/AppLayout.jsx';
import { RoomDirectory } from '../components/rooms/RoomDirectory.jsx';
import './Dashboard.css';

export const Rooms = () => {
  return (
    <AppLayout>
      <div className="card" style={{ padding: 20 }}>
        <RoomDirectory />
      </div>
    </AppLayout>
  );
};

export default Rooms;
