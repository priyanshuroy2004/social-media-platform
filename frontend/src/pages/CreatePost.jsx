import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import { ImagePlus, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function CreatePost() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const loggedInUserId = localStorage.getItem('user_id');
  const loggedInUsername = localStorage.getItem('username');
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      // Create a preview URL
      const url = URL.createObjectURL(selectedFile);
      setPreview(url);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loggedInUserId) {
      navigate('/login');
      return;
    }
    
    if (!file) {
      setError("Please select a photo or video to upload!");
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('user_id', loggedInUserId);
    formData.append('caption', caption);
    formData.append('file', file);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/posts', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Failed to create post');
      }

      // Redirect to profile to see the new post
      navigate(`/profile/${loggedInUsername}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="home-container">
      <Navbar />
      <div className="glass-panel" style={{ padding: '2rem', width: '100%', maxWidth: '500px', margin: '0 auto' }}>
        <h1 className="gradient-text" style={{ textAlign: 'center', marginBottom: '2rem' }}>Create New Post</h1>
        
        {error && <div style={{ color: '#ef4444', marginBottom: '1rem', textAlign: 'center', backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '10px', borderRadius: '8px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div style={{ 
            width: '100%', 
            aspectRatio: '1/1', 
            border: '2px dashed var(--surface-border)', 
            borderRadius: '12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            position: 'relative',
            cursor: 'pointer',
            backgroundColor: 'rgba(0,0,0,0.2)'
          }}
          onClick={() => document.getElementById('photo-upload').click()}
          >
            {preview ? (
              file && file.type.startsWith('video/') ? (
                <video src={preview} style={{ width: '100%', height: '100%', objectFit: 'cover' }} controls muted />
              ) : (
                <img src={preview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )
            ) : (
              <>
                <ImagePlus size={48} color="var(--text-secondary)" style={{ marginBottom: '1rem' }} />
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Click to select a photo or video</p>
              </>
            )}
            <input 
              id="photo-upload"
              type="file" 
              accept="image/*,video/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Caption</label>
            <textarea 
              className="input-field" 
              placeholder="Write a caption..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              style={{ minHeight: '100px', resize: 'vertical', padding: '12px' }}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px' }}>
            {loading && <Loader2 className="spinner" size={18} />}
            {loading ? 'Uploading Post...' : 'Share Post'}
          </button>
        </form>
      </div>
    </div>
  );
}
