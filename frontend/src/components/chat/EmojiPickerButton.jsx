import { useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';

const EMOJI_GROUPS = [
  ['😀', '😄', '😁', '😊', '🙂', '😉', '😍', '🥳', '😎', '🤔', '😅', '🙏'],
  ['👍', '👏', '🙌', '🤝', '💪', '🎉', '🔥', '✨', '💯', '❤️', '💙', '🚀'],
  ['👋', '💬', '📌', '✅', '⚡', '☕', '📅', '📝', '🎯', '🏆', '👀', '💡'],
];

export const EmojiPickerButton = ({ onSelect }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div style={{ position: 'relative' }} ref={wrapRef}>
      <button
        type="button"
        className="btn-icon"
        onClick={() => setOpen((p) => !p)}
        aria-label="Insert emoji"
        title="Insert emoji"
      >
        <Smile size={20} />
      </button>

      {open && (
        <div className="emoji-popover" role="dialog" aria-label="Emoji picker">
          {EMOJI_GROUPS.map((row, idx) => (
            <div key={idx} className="emoji-row">
              {row.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="emoji-btn"
                  onClick={() => {
                    onSelect(emoji);
                    setOpen(false);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
