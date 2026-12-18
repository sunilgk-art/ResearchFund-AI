import { useEffect, useState } from 'react';
import { NotificationApi } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function NotificationsDrawer({ open, onClose, onUnreadChange }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await NotificationApi.list({ per_page: 25 });
      const list = res.data?.notifications || [];
      setItems(list);
      const unread = list.filter((n) => !n.is_read).length;
      onUnreadChange?.(unread);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadNotifications();
  }, [open]);

  const handleMarkRead = async (id) => {
    try {
      await NotificationApi.markRead(id);
      setItems((prev) => {
        const next = prev.map((n) => (n.id === id || n.notification_id === id ? { ...n, is_read: true } : n));
        onUnreadChange?.(next.filter((n) => !n.is_read).length);
        return next;
      });
    } catch {
      toast.error('Could not mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await NotificationApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      onUnreadChange?.(0);
      toast.success('All notifications marked as read.');
    } catch {
      toast.error('Could not update notifications.');
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await NotificationApi.remove(id);
      setItems((prev) => {
        const next = prev.filter((n) => (n.id || n.notification_id) !== id);
        onUnreadChange?.(next.filter((n) => !n.is_read).length);
        return next;
      });
    } catch {
      toast.error('Could not delete notification.');
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2999,
            background: 'rgba(0,0,0,.3)',
          }}
        />
      )}
      <div className={`notif-panel ${open ? 'open' : ''}`}>
        <div className="notif-panel-header">
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 700 }}>🔔 Notifications</div>
            <div style={{ fontSize: '.78rem', opacity: 0.7 }}>
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn btn-sm"
              style={{
                background: 'rgba(255,255,255,.15)',
                border: '1px solid rgba(255,255,255,.25)',
                color: '#fff',
                fontSize: '.78rem',
              }}
              onClick={handleMarkAllRead}
            >
              Mark all read
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#fff',
                fontSize: '1.3rem',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="notif-panel-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              <div className="spinner" style={{ margin: '0 auto 12px' }} />
              Loading notifications…
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🔕</div>
              <p>No notifications yet.</p>
            </div>
          ) : (
            items.map((n) => {
              const nid = n.id || n.notification_id;
              return (
                <div
                  key={nid}
                  className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                  onClick={() => !n.is_read && handleMarkRead(nid)}
                  style={{ cursor: !n.is_read ? 'pointer' : 'default' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ fontSize: '.88rem', color: 'var(--navy)', lineHeight: 1.4 }}>
                      {n.message}
                    </div>
                    <button
                      onClick={(e) => handleDelete(e, nid)}
                      title="Delete notification"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        fontSize: '.85rem',
                        flexShrink: 0,
                      }}
                    >
                      ✕
                    </button>
                  </div>
                  <div style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
