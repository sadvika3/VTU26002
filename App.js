import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import './App.css';

const TYPE_WEIGHTS = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

function App() {
  const [notifications, setNotifications] = useState([]);
  const [limit, setLimit] = useState(10);
  const [notificationType, setNotificationType] = useState('All');
  const [viewedIds, setViewedIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const cumulativeStorage = useRef(new Map());

  const processPrioritySorting = useCallback((dataArray) => {
    return [...dataArray].sort((a, b) => {
      const weightA = TYPE_WEIGHTS[a.Type] || 0;
      const weightB = TYPE_WEIGHTS[b.Type] || 0;

      if (weightA !== weightB) {
        return weightB - weightA;
      }

      return new Date(b.Timestamp) - new Date(a.Timestamp);
    });
  }, []);

  const syncNotificationStream = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const queryParams = { limit, page };

      if (notificationType !== 'All') {
        queryParams.type = notificationType;
      }

      const response = await axios.get(
        'https://4.224.186.213/evaluation-service/notifications',
        { params: queryParams }
      );

      const backendData = response.data.notifications || [];
      backendData.forEach((item) => {
        cumulativeStorage.current.set(item.ID, item);
      });

      const compiledCollection = Array.from(cumulativeStorage.current.values());
      const finalizedSortedGrid = processPrioritySorting(compiledCollection);

      setNotifications(finalizedSortedGrid);
    } catch (err) {
      setError(err.message || 'Error occurred connecting to the notification endpoint.');
    } finally {
      setLoading(false);
    }
  }, [limit, page, notificationType, processPrioritySorting]);

  useEffect(() => {
    syncNotificationStream();
  }, [syncNotificationStream]);

  const markAllAsRead = () => {
    setViewedIds((prev) => {
      const updated = new Set(prev);
      notifications.forEach((item) => updated.add(item.ID));
      return updated;
    });
  };

  const markAsRead = (id) => {
    setViewedIds((prev) => {
      const updated = new Set(prev);
      updated.add(id);
      return updated;
    });
  };

  return (
    <div className="dashboard-root">
      <header className="dashboard-header">
        <div className="header-branding">
          <h1>Campus Priority Hub</h1>
          <p>Real-time algorithmic stream sorting pipeline</p>
        </div>

        <button className="global-action-btn" onClick={markAllAsRead}>
          Mark Page As Read
        </button>
      </header>

      <section className="filter-panel">
        <div className="field-group">
          <label htmlFor="limitParam">Display Limit</label>
          <select
            id="limitParam"
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={10}>10 Notifications</option>
            <option value={15}>15 Notifications</option>
            <option value={20}>20 Notifications</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="typeParam">Classification Filter</label>
          <select
            id="typeParam"
            value={notificationType}
            onChange={(e) => {
              setNotificationType(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Feed Categories</option>
            <option value="Placement">Placements</option>
            <option value="Result">Academic Results</option>
            <option value="Event">Events</option>
          </select>
        </div>

        <div className="pagination-controls">
          <button
            className="nav-btn"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
          >
            Prev
          </button>

          <span className="page-indicator">Page {page}</span>

          <button className="nav-btn" onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>

        <button
          className="sync-action-btn"
          onClick={syncNotificationStream}
          disabled={loading}
        >
          {loading ? 'Syncing...' : 'Force Refetch'}
        </button>
      </section>

      {error && <div className="exception-banner">Network Error: {error}</div>}

      <main className="notification-workspace">
        {notifications.length > 0 ? (
          notifications.map((node) => {
            const isRead = viewedIds.has(node.ID);
            return (
              <article
                key={node.ID}
                className={`notification-card type-${node.Type.toLowerCase()} ${
                  isRead ? 'state-read' : 'state-unread'
                }`}
                onClick={() => markAsRead(node.ID)}
              >
                <div className="card-topline">
                  <span className="category-tag">{node.Type}</span>
                  <span className="status-marker">
                    {isRead ? 'Viewed' : 'New Update'}
                  </span>
                </div>

                <p className="card-payload">{node.Message}</p>

                <div className="card-footer">
                  <span className="node-id">Hash: {node.ID.substring(0, 8)}</span>
                  <span className="node-time">
                    {new Date(node.Timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </article>
            );
          })
        ) : (
          !loading && (
            <div className="fallback-empty">
              No prioritized notifications found matching filter vectors.
            </div>
          )
        )}
      </main>
    </div>
  );
}

export default App;
