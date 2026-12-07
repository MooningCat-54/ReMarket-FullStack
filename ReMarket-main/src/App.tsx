import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { Auth } from './pages/Auth/Auth';
import { Admin } from './pages/Admin/Admin';
import { CreatePost } from './pages/CreateTabs/CreatePost';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Home } from './pages/Home/Home';
import { LiveAuction } from './pages/LiveAuction/LiveAuction';
import { Marketplace } from './pages/Marketplace/Marketplace';
import { Messages } from './pages/Messages/Messages';
import { ProductDetail } from './pages/ProductDetail/ProductDetail';
import { Settings } from './pages/Settings/Settings';
import { StoreManagement } from './pages/StoreManagement/StoreManagement';
import { UserProfile } from './pages/UserProfile/UserProfile';

import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';

import './styles/global.css';

function App() {
  return (
    <Router>
      <AuthProvider>
      <div className="app-wrapper">
        <Navbar />
        
        <Routes>
          <Route path="/" element={<Home />} />
          
          <Route path="/auth" element={<Auth />} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
          
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/create" element={<RequireAuth><CreatePost /></RequireAuth>} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          
          <Route path="/profile" element={<RequireAuth><UserProfile /></RequireAuth>} />
          <Route path="/profile/bireysel" element={<Navigate to="/profile" replace />} />
          <Route path="/profile/kurumsal" element={<Navigate to="/profile" replace />} />
          <Route path="/profile/:userId" element={<UserProfile />} />
          <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
          <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
          <Route path="/store-management" element={<RequireAuth corporateOnly><StoreManagement /></RequireAuth>} />
          
          <Route path="/product/:productId" element={<ProductDetail />} />
          <Route path="/auction/:productId" element={<LiveAuction />} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <Footer />
      </div>
      </AuthProvider>
    </Router>
  );
}

export default App;