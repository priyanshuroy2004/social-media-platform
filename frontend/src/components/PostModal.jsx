import React from 'react';
import Post from './Post';

export default function PostModal({ post, loggedInUserId, onClose, onDelete }) {
  if (!post) return null;

  return (
    <div 
      className="modal-overlay post-modal-overlay" 
      style={{ 
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
        backgroundColor: 'rgba(0,0,0,0.85)', 
        display: 'flex', alignItems: 'center', justifyContent: 'center', 
        zIndex: 2000
      }} 
      onClick={onClose}
    >
      <div 
        className="post-modal-content"
        style={{ 
          width: '100%', maxWidth: '600px', 
          maxHeight: '90vh', overflowY: 'auto',
          position: 'relative'
        }} 
        onClick={e => e.stopPropagation()}
      >
        <button 
          onClick={onClose} 
          style={{ 
            position: 'absolute', top: '15px', right: '15px', 
            background: 'rgba(0,0,0,0.5)', border: 'none', color: 'white', 
            fontSize: '1.5rem', cursor: 'pointer', zIndex: 1001,
            width: '35px', height: '35px', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          &times;
        </button>
        <div style={{ margin: 0, padding: 0 }}>
          <Post post={post} loggedInUserId={loggedInUserId} onDelete={onDelete} />
        </div>
      </div>
    </div>
  );
}
