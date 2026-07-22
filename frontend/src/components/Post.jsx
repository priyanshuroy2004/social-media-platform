import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, Bookmark, MoreHorizontal, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Post.css';

export default function Post({ post, loggedInUserId, onDelete }) {
  const navigate = useNavigate();
  const [liked, setLiked] = useState(post.is_liked > 0);
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  
  const [bookmarked, setBookmarked] = useState(post.is_bookmarked > 0);
  
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [commentsCount, setCommentsCount] = useState(post.comments_count || 0);

  const [showDropdown, setShowDropdown] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  
  const loggedInUsername = localStorage.getItem('username');

  const handleLike = async () => {
    // Optimistic UI update
    setLiked(!liked);
    setLikesCount(liked ? likesCount - 1 : likesCount + 1);

    try {
      await fetch('http://127.0.0.1:8000/api/posts/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: parseInt(loggedInUserId), post_id: post.post_id })
      });
    } catch (err) {
      console.error("Failed to like post:", err);
      // Revert on failure
      setLiked(liked);
      setLikesCount(liked ? likesCount : likesCount - 1);
    }
  };

  const handleBookmark = async () => {
    setBookmarked(!bookmarked);
    try {
      await fetch('http://127.0.0.1:8000/api/posts/bookmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: parseInt(loggedInUserId), post_id: post.post_id })
      });
    } catch (err) {
      console.error("Failed to bookmark post:", err);
      setBookmarked(bookmarked);
    }
  };

  const loadComments = async () => {
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/posts/${post.post_id}/comments?viewer_id=${loggedInUserId}`);
      if (res.ok) {
        const data = await res.json();
        setComments(data);
      }
    } catch (err) {
      console.error("Failed to load comments", err);
    }
  };

  const handleToggleComments = () => {
    if (!showComments) {
      loadComments();
    }
    setShowComments(!showComments);
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const res = await fetch(`http://127.0.0.1:8000/api/posts/${post.post_id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: parseInt(loggedInUserId), text: newComment })
      });
      if (res.ok) {
        setNewComment('');
        setCommentsCount(commentsCount + 1);
        loadComments(); // reload to show new comment
      }
    } catch (err) {
      console.error("Failed to post comment", err);
    }
  };

  const handleCommentLike = async (commentId, isLiked, likesCount) => {
    setComments(prev => prev.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          is_liked: !isLiked,
          likes_count: isLiked ? c.likes_count - 1 : c.likes_count + 1
        };
      }
      return c;
    }));

    try {
      await fetch('http://127.0.0.1:8000/api/comments/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: parseInt(loggedInUserId), comment_id: commentId })
      });
    } catch (err) {
      console.error("Failed to like comment:", err);
      setComments(prev => prev.map(c => {
        if (c.id === commentId) {
          return {
            ...c,
            is_liked: isLiked,
            likes_count: likesCount
          };
        }
        return c;
      }));
    }
  };

  // Double click image to like
  const handleDoubleClick = (e) => {
    e.preventDefault();
    if (!liked) handleLike();
  };

  const handleDeletePost = async () => {
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/posts/${post.post_id}?user_id=${loggedInUserId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsDeleted(true);
        if (onDelete) onDelete(post.post_id);
      }
    } catch (err) {
      console.error("Failed to delete post", err);
    }
  };

  if (isDeleted) return null;

  return (
    <div className="post-card glass-panel">
      {/* Header */}
      <div className="post-header">
        <div 
          className="post-user-info" 
          onClick={() => navigate(`/profile/${post.username}`)}
          style={{ cursor: 'pointer' }}
        >
          {post.user_photo ? (
            <img src={post.user_photo} alt={post.username} className="post-avatar" />
          ) : (
            <div className="post-avatar" style={{ backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={16} />
            </div>
          )}
          <span className="post-username">{post.username}</span>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginLeft: '8px' }}>
            {new Date(post.created_at).toLocaleDateString()}
          </span>
        </div>
        
        {loggedInUsername === post.username && (
          <div style={{ position: 'relative' }}>
            <button className="action-btn" onClick={() => setShowDropdown(!showDropdown)}>
              <MoreHorizontal size={20} />
            </button>
            {showDropdown && (
              <div 
                className="glass-panel" 
                style={{ 
                  position: 'absolute', right: 0, top: '30px', 
                  zIndex: 10, padding: '0.5rem', borderRadius: '8px',
                  minWidth: '120px', boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
                }}
              >
                <button 
                  onClick={() => { setShowDropdown(false); setShowDeleteConfirm(true); }}
                  style={{ 
                    background: 'none', border: 'none', color: 'var(--danger)', 
                    width: '100%', textAlign: 'left', padding: '0.5rem', 
                    cursor: 'pointer', fontWeight: 'bold' 
                  }}
                >
                  Delete Post
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Media */}
      <div className="post-image-container" onDoubleClick={handleDoubleClick}>
        {post.video_url ? (
          <video 
            src={post.video_url} 
            className="post-image" 
            controls 
            loop 
            style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: 'black' }}
          />
        ) : (
          <img src={post.photo_url} alt="Post content" className="post-image" />
        )}
      </div>

      {/* Actions */}
      <div className="post-actions">
        <div className="action-group">
          <button className={`action-btn ${liked ? 'liked' : ''}`} onClick={handleLike}>
            <Heart size={24} fill={liked ? 'currentColor' : 'none'} />
          </button>
          <button className="action-btn" onClick={handleToggleComments}>
            <MessageCircle size={24} />
          </button>
        </div>
        <button className={`action-btn ${bookmarked ? 'bookmarked' : ''}`} onClick={handleBookmark} style={{ color: bookmarked ? 'var(--primary)' : 'inherit' }}>
          <Bookmark size={24} fill={bookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Likes Count */}
      <div className="post-likes">
        {likesCount} {likesCount === 1 ? 'like' : 'likes'}
      </div>

      {/* Caption */}
      <div className="post-caption">
        <span 
          className="post-username" 
          onClick={() => navigate(`/profile/${post.username}`)}
          style={{ cursor: 'pointer' }}
        >
          {post.username}
        </span> {post.caption}
      </div>

      {/* Comments section */}
      {commentsCount > 0 && !showComments && (
        <div 
          className="view-comments" 
          onClick={handleToggleComments}
          style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', padding: '0 16px', cursor: 'pointer', marginBottom: '8px' }}
        >
          View all {commentsCount} comments
        </div>
      )}

      {showComments && (
        <div className="comments-section" style={{ padding: '0 16px', marginBottom: '12px' }}>
          {comments.map(c => (
            <div key={c.id} style={{ marginBottom: '8px', fontSize: '0.9rem', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div style={{ flexGrow: 1, paddingRight: '12px' }}>
                <span 
                  className="post-username" 
                  onClick={() => navigate(`/profile/${c.username}`)}
                  style={{ cursor: 'pointer', marginRight: '6px' }}
                >
                  {c.username}
                </span> 
                <span>{c.text}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', minWidth: '30px' }}>
                <Heart 
                  size={14} 
                  fill={c.is_liked ? 'var(--danger)' : 'none'} 
                  color={c.is_liked ? 'var(--danger)' : 'var(--text-secondary)'} 
                  style={{ cursor: 'pointer', marginBottom: '2px', transition: 'transform 0.2s' }}
                  onClick={() => handleCommentLike(c.id, c.is_liked, c.likes_count)}
                />
                {c.likes_count > 0 && <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{c.likes_count}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Comment */}
      <div className="post-add-comment" style={{ padding: '12px 16px', borderTop: '1px solid var(--surface-border)', display: 'flex' }}>
        <form onSubmit={handlePostComment} style={{ display: 'flex', width: '100%' }}>
          <input 
            type="text" 
            placeholder="Add a comment..." 
            className="comment-input"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            style={{ flexGrow: 1, background: 'transparent', border: 'none', color: 'white', outline: 'none' }}
          />
          <button 
            type="submit" 
            className="post-comment-btn" 
            style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: '600', cursor: 'pointer', opacity: newComment.trim() ? 1 : 0.5 }}
            disabled={!newComment.trim()}
          >
            Post
          </button>
        </form>
      </div>

      {showDeleteConfirm && (
        <div className="modal-overlay" style={{position: 'fixed', top:0, left:0, right:0, bottom:0, backgroundColor: 'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex: 9999}}>
          <div className="glass-panel" style={{padding: '2rem', textAlign: 'center', borderRadius: '16px', maxWidth: '350px'}}>
            <h3 style={{marginBottom: '1rem', color: 'var(--text-primary)'}}>Delete Post</h3>
            <p style={{marginBottom: '2rem', color: 'var(--text-secondary)'}}>Are you sure you want to delete this post? This action cannot be undone.</p>
            <div style={{display: 'flex', gap: '1rem', justifyContent: 'center'}}>
              <button className="btn btn-secondary" onClick={() => setShowDeleteConfirm(false)}>No, Cancel</button>
              <button className="btn btn-primary" style={{backgroundColor: 'var(--danger)', borderColor: 'var(--danger)'}} onClick={handleDeletePost}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
