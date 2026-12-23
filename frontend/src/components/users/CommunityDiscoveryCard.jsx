import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MessageSquarePlus, Search, Users, X } from 'lucide-react';
import { Avatar } from '../common/Avatar.jsx';
import { userService } from '../../services/user.service.js';
import { chatService } from '../../services/chat.service.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../../services/api.js';

export const CommunityDiscoveryCard = () => {
  const navigate = useNavigate();
  const { isUserOnline } = useSocket();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [startingUserId, setStartingUserId] = useState(null);
  const debounceRef = useRef(null);

  const runSearch = async (searchTerm) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    setIsSearching(true);
    try {
      const users = await userService.searchUsers(trimmed, 8);
      setResults(users || []);
      setHasSearched(true);
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Unable to search users right now.'),
      });
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      setHasSearched(false);
      return undefined;
    }
    debounceRef.current = setTimeout(() => {
      runSearch(query);
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      navigate('/users');
      return;
    }
    runSearch(query);
  };

  const handleStartChat = async (targetUser) => {
    setStartingUserId(targetUser._id);
    try {
      const conversation = await chatService.createOrGetDirectConversation(targetUser._id);
      navigate(`/chats/${conversation._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Could not start conversation.'),
      });
    } finally {
      setStartingUserId(null);
    }
  };

  return (
    <section className="card discovery-card" aria-label="Community Discovery">
      <div className="discovery-top">
        <div className="discovery-icon-box" aria-hidden="true">
          <Users size={22} />
        </div>
        <div>
          <h2 className="discovery-heading">Connect with the Community</h2>
          <p className="discovery-subtext">
            Discover users and start conversations instantly.
          </p>
        </div>
      </div>

      <form className="discovery-search-row" onSubmit={handleSubmit}>
        <div className="discovery-input-wrap">
          <Search size={17} className="discovery-input-icon" />
          <input
            type="text"
            className="input-field discovery-input"
            placeholder="Search by name or @username..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search registered users"
          />
          {query && (
            <button
              type="button"
              className="discovery-clear-btn"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button type="submit" className="btn btn-primary discovery-search-btn" disabled={isSearching}>
          {isSearching ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
          <span>Search</span>
        </button>
      </form>

      {hasSearched && (
        <div className="discovery-results" role="region" aria-label="Search results">
          {results.length === 0 ? (
            <div className="discovery-empty">
              No users matched &ldquo;{query.trim()}&rdquo;. Try another name or username.
            </div>
          ) : (
            <div className="discovery-results-grid">
              {results.map((person) => {
                const online = isUserOnline(person._id) || person.isOnline;
                return (
                  <div key={person._id} className="discovery-user-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <Avatar
                        name={person.name || person.username || 'User'}
                        src={person.avatar}
                        size={38}
                        showStatus
                        isOnline={online}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="discovery-user-name">
                          {person.name || person.username || 'Unknown User'}
                        </div>
                        <div className="discovery-user-handle">@{person.username || 'user'}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleStartChat(person)}
                      disabled={startingUserId === person._id}
                    >
                      {startingUserId === person._id ? (
                        <Loader2 size={14} className="spin" />
                      ) : (
                        <MessageSquarePlus size={14} />
                      )}
                      Message
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
