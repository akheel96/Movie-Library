import { useState, memo } from 'react';

const ShareModal = memo(function ShareModal({ movie, onClose }) {
  const [copied, setCopied] = useState(false);
  
  const shareUrl = `${window.location.origin}/movie/${movie.id}`;
  const shareText = `Check out "${movie.title}" (${movie.year}) on MovieLib India!`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);

  const socialLinks = [
    {
      name: 'WhatsApp',
      icon: '📱',
      color: '#25D366',
      url: `https://wa.me/?text=${encodedText}%20${encodedUrl}`
    },
    {
      name: 'X (Twitter)',
      icon: '𝕏',
      color: '#000000',
      url: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`
    },
    {
      name: 'Facebook',
      icon: '📘',
      color: '#1877F2',
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`
    },
    {
      name: 'Instagram',
      icon: '📸',
      color: '#E4405F',
      url: null, // Instagram doesn't support direct web sharing
      action: 'copy'
    }
  ];

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleSocialClick = (link) => {
    if (link.action === 'copy' || !link.url) {
      copyToClipboard();
      return;
    }
    window.open(link.url, '_blank', 'width=600,height=400');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content share-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        
        <h2 style={{ marginBottom: '0.5rem' }}>Share Movie</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Share "{movie.title}" with friends
        </p>

        {/* Movie Preview */}
        <div className="share-preview">
          <img 
            src={movie.poster} 
            alt={movie.title}
            onError={(e) => {
              e.target.src = 'https://via.placeholder.com/80x120?text=No+Poster';
            }}
          />
          <div className="share-preview-info">
            <h3>{movie.title}</h3>
            <p>{movie.year} • ⭐ {Number(movie.imdbRating || movie.rating || 0).toFixed(1)}/10</p>
          </div>
        </div>

        {/* Copy Link */}
        <div className="share-link-box">
          <input 
            type="text" 
            value={shareUrl} 
            readOnly 
            onClick={(e) => e.target.select()}
          />
          <button 
            className={`btn ${copied ? 'btn-success' : 'btn-primary'}`}
            onClick={copyToClipboard}
          >
            {copied ? '✓ Copied!' : '📋 Copy'}
          </button>
        </div>

        {/* Social Links */}
        <div className="share-social-grid">
          {socialLinks.map(link => (
            <button
              key={link.name}
              className="share-social-btn"
              onClick={() => handleSocialClick(link)}
              style={{ '--social-color': link.color }}
              title={link.action === 'copy' ? 'Copy link for Instagram' : `Share on ${link.name}`}
            >
              <span className="share-social-icon">{link.icon}</span>
              <span className="share-social-name">{link.name}</span>
            </button>
          ))}
        </div>

        {/* Native Share (if available) */}
        {navigator.share && (
          <button 
            className="btn btn-secondary"
            style={{ width: '100%', marginTop: '1rem' }}
            onClick={async () => {
              try {
                await navigator.share({
                  title: movie.title,
                  text: shareText,
                  url: shareUrl
                });
              } catch (err) {
                if (err.name !== 'AbortError') {
                  copyToClipboard();
                }
              }
            }}
          >
            📤 More Sharing Options
          </button>
        )}
      </div>
    </div>
  );
});

export default ShareModal;
