from fastapi import FastAPI, HTTPException, status, File, UploadFile, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import bcrypt
import shutil
import os
from database import get_db_connection

app = FastAPI(title="Social Media API")

# Mount uploads directory
os.makedirs("uploads/profiles", exist_ok=True)
os.makedirs("uploads/posts", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Models for requests
class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class EditProfileRequest(BaseModel):
    user_id: int
    bio: str = None
    old_password: str = None
    new_password: str = None

class FollowRequest(BaseModel):
    follower_id: int
    followee_id: int

class PostActionRequest(BaseModel):
    user_id: int
    post_id: int

class CommentRequest(BaseModel):
    user_id: int
    text: str

class CommentActionRequest(BaseModel):
    user_id: int
    comment_id: int

# Helper functions for password hashing using bcrypt directly
def verify_password(plain_password, hashed_password):
    # bcrypt requires bytes
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def get_password_hash(password):
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

@app.get("/")
def read_root():
    return {"message": "Welcome to the Python FastAPI Social Media Backend!"}

@app.post("/api/register", status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Check if user already exists
    cursor.execute("SELECT * FROM users WHERE username = %s OR email = %s", (request.username, request.email))
    existing_user = cursor.fetchone()
    
    if existing_user:
        cursor.close()
        db.close()
        raise HTTPException(status_code=400, detail="Username or email already registered")
        
    # Hash password and insert
    hashed_password = get_password_hash(request.password)
    insert_query = """
        INSERT INTO users (username, email, password_hash) 
        VALUES (%s, %s, %s)
    """
    cursor.execute(insert_query, (request.username, request.email, hashed_password))
    db.commit()
    
    cursor.close()
    db.close()
    return {"message": "User registered successfully!"}

@app.post("/api/login")
def login(request_body: LoginRequest, request: Request):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Fetch user by username
    cursor.execute("SELECT * FROM users WHERE username = %s", (request_body.username,))
    user = cursor.fetchone()
    
    # Verify user exists and password is correct
    if not user or not user.get("password_hash"):
        cursor.close()
        db.close()
        raise HTTPException(status_code=401, detail="Invalid username or password")
        
    if not verify_password(request_body.password, user["password_hash"]):
        cursor.close()
        db.close()
        raise HTTPException(status_code=401, detail="Invalid username or password")
        
    # Log the successful login with IP address
    ip_address = request.client.host if request.client else "unknown"
    try:
        cursor.execute("INSERT INTO login (user_id, ip) VALUES (%s, %s)", (user["user_id"], ip_address))
        db.commit()
    except Exception as e:
        print(f"Failed to record login history: {e}")
        
    cursor.close()
    db.close()
    
    # In a real app, generate a JWT token here. We are returning a dummy token.
    return {
        "message": "Logged in successfully!", 
        "user_id": user["user_id"],
        "username": user["username"],
        "token": "fake-jwt-token"
    }


@app.get("/api/search/users")
def search_users(query: str):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    search_pattern = f"%{query}%"
    cursor.execute("SELECT user_id, username, profile_photo_url FROM users WHERE username LIKE %s LIMIT 10", (search_pattern,))
    users = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return users

@app.get("/api/search/all")
def search_all(query: str):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    users = []
    hashtags = []
    
    if query.startswith('#'):
        hashtag_query = query.lstrip('#')
        if hashtag_query:
            hash_pattern = f"%{hashtag_query}%"
            cursor.execute("SELECT hashtag_id, hashtag_name FROM hashtags WHERE hashtag_name LIKE %s LIMIT 10", (hash_pattern,))
            hashtags = cursor.fetchall()
    else:
        search_pattern = f"%{query}%"
        cursor.execute("SELECT user_id, username, profile_photo_url FROM users WHERE username LIKE %s LIMIT 10", (search_pattern,))
        users = cursor.fetchall()
        
        hash_pattern = f"%{query}%"
        cursor.execute("SELECT hashtag_id, hashtag_name FROM hashtags WHERE hashtag_name LIKE %s LIMIT 10", (hash_pattern,))
        hashtags = cursor.fetchall()
        
    cursor.close()
    db.close()
    return {"users": users, "hashtags": hashtags}

@app.get("/api/users/{username}")
def get_user_profile(username: str, viewer_id: int = None):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Fetch user info
    cursor.execute("SELECT user_id, username, bio, profile_photo_url FROM users WHERE username = %s", (username,))
    user = cursor.fetchone()
    
    if not user:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    # Fetch followers/following count
    cursor.execute("SELECT COUNT(*) as followers_count FROM follows WHERE followee_id = %s", (user["user_id"],))
    followers = cursor.fetchone()["followers_count"]
    
    cursor.execute("SELECT COUNT(*) as following_users FROM follows WHERE follower_id = %s", (user["user_id"],))
    following_users = cursor.fetchone()["following_users"]
    
    cursor.execute("SELECT COUNT(*) as following_hashtags FROM hashtag_follow WHERE user_id = %s", (user["user_id"],))
    following_hashtags = cursor.fetchone()["following_hashtags"]
    
    following = following_users + following_hashtags
    
    # Fetch post count
    cursor.execute("SELECT COUNT(*) as posts_count FROM post WHERE user_id = %s", (user["user_id"],))
    posts_count = cursor.fetchone()["posts_count"]
    
    # Check if viewing user is following this user
    is_following = False
    if viewer_id:
        cursor.execute("SELECT * FROM follows WHERE follower_id = %s AND followee_id = %s", (viewer_id, user["user_id"]))
        if cursor.fetchone():
            is_following = True
            
    cursor.close()
    db.close()
    
    return {
        "user": user,
        "followers": followers,
        "following": following,
        "posts_count": posts_count,
        "is_following": is_following
    }

@app.get("/api/users/{username}/posts")
def get_user_posts(username: str, viewer_id: int = None):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
    user = cursor.fetchone()
    if not user:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    user_id = user["user_id"]
    
    query = """
        SELECT p.post_id, p.caption, p.created_at, ph.photo_url, v.video_url, u.username, u.profile_photo_url as user_photo,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
            (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = %s) as is_liked,
            (SELECT COUNT(*) FROM bookmarks WHERE post_id = p.post_id AND user_id = %s) as is_bookmarked
        FROM post p 
        JOIN users u ON p.user_id = u.user_id
        LEFT JOIN photos ph ON p.post_id = ph.post_id 
        LEFT JOIN videos v ON p.post_id = v.post_id
        WHERE p.user_id = %s 
        ORDER BY p.created_at DESC
    """
    cursor.execute(query, (viewer_id, viewer_id, user_id))
    posts = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return posts

@app.get("/api/users/{username}/bookmarks")
def get_user_bookmarks(username: str, viewer_id: int = None):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # 1. Get user_id from username
    cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
    user_row = cursor.fetchone()
    if not user_row:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    user_id = user_row["user_id"]
    
    # Only allow fetching bookmarks if viewer_id == user_id
    if viewer_id is None or viewer_id != user_id:
        cursor.close()
        db.close()
        raise HTTPException(status_code=403, detail="Not authorized to view these bookmarks")
    
    # 2. Fetch bookmarked posts
    query = """
        SELECT 
            p.post_id, p.caption, p.created_at, 
            ph.photo_url, v.video_url, 
            u.username, u.profile_photo_url as user_photo,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = %s) as is_liked,
            1 as is_bookmarked,
            (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count
        FROM bookmarks b
        JOIN post p ON b.post_id = p.post_id
        JOIN users u ON p.user_id = u.user_id
        LEFT JOIN photos ph ON p.post_id = ph.post_id
        LEFT JOIN videos v ON p.post_id = v.post_id
        WHERE b.user_id = %s
        ORDER BY b.created_at DESC
    """
    cursor.execute(query, (viewer_id, user_id))
    bookmarks = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return bookmarks

@app.get("/api/users/{username}/followers")
def get_user_followers(username: str):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
    user_row = cursor.fetchone()
    if not user_row:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    user_id = user_row["user_id"]
    
    query = """
        SELECT u.user_id as id, u.username, u.profile_photo_url, u.bio, 'user' as type
        FROM follows f
        JOIN users u ON f.follower_id = u.user_id
        WHERE f.followee_id = %s
    """
    cursor.execute(query, (user_id,))
    followers = cursor.fetchall()
    
    cursor.close()
    db.close()
    return followers

@app.get("/api/users/{username}/following")
def get_user_following(username: str):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
    user_row = cursor.fetchone()
    if not user_row:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    user_id = user_row["user_id"]
    
    query_users = """
        SELECT u.user_id as id, u.username, u.profile_photo_url, u.bio, 'user' as type
        FROM follows f
        JOIN users u ON f.followee_id = u.user_id
        WHERE f.follower_id = %s
    """
    cursor.execute(query_users, (user_id,))
    following_users = cursor.fetchall()
    
    query_hashtags = """
        SELECT h.hashtag_id as id, h.hashtag_name as username, NULL as profile_photo_url, 'Hashtag' as bio, 'hashtag' as type
        FROM hashtag_follow hf
        JOIN hashtags h ON hf.hashtag_id = h.hashtag_id
        WHERE hf.user_id = %s
    """
    cursor.execute(query_hashtags, (user_id,))
    following_hashtags = cursor.fetchall()
    
    cursor.close()
    db.close()
    return following_users + following_hashtags

@app.put("/api/users/edit")
async def edit_profile(
    user_id: int = Form(...),
    bio: str = Form(None),
    old_password: str = Form(None),
    new_password: str = Form(None),
    profile_photo: UploadFile = File(None)
):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Verify user
    cursor.execute("SELECT * FROM users WHERE user_id = %s", (user_id,))
    user = cursor.fetchone()
    
    if not user:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
        
    # Handle Photo Upload
    if profile_photo and profile_photo.filename:
        file_extension = os.path.splitext(profile_photo.filename)[1]
        file_name = f"profile_{user_id}{file_extension}"
        file_path = f"uploads/profiles/{file_name}"
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(profile_photo.file, buffer)
            
        photo_url = f"http://127.0.0.1:8000/{file_path}"
        cursor.execute("UPDATE users SET profile_photo_url = %s WHERE user_id = %s", (photo_url, user_id))
        
    # Update password if requested
    if old_password and new_password:
        if not verify_password(old_password, user["password_hash"]):
            cursor.close()
            db.close()
            raise HTTPException(status_code=400, detail="Incorrect current password")
            
        hashed_password = get_password_hash(new_password)
        cursor.execute("UPDATE users SET password_hash = %s WHERE user_id = %s", (hashed_password, user_id))
        
    # Update bio if requested
    if bio is not None:
        cursor.execute("UPDATE users SET bio = %s WHERE user_id = %s", (bio, user_id))
        
    db.commit()
    cursor.close()
    db.close()
    
    return {"message": "Profile updated successfully"}

@app.post("/api/users/follow")
def toggle_follow(request: FollowRequest):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Check if already following
    cursor.execute("SELECT * FROM follows WHERE follower_id = %s AND followee_id = %s", (request.follower_id, request.followee_id))
    existing_follow = cursor.fetchone()
    
    if existing_follow:
        # Unfollow
        cursor.execute("DELETE FROM follows WHERE follower_id = %s AND followee_id = %s", (request.follower_id, request.followee_id))
        action = "unfollowed"
    else:
        # Follow
        cursor.execute("INSERT INTO follows (follower_id, followee_id) VALUES (%s, %s)", (request.follower_id, request.followee_id))
        action = "followed"
        
        # Add Notification
        cursor.execute("SELECT username FROM users WHERE user_id = %s", (request.follower_id,))
        follower_username = cursor.fetchone()["username"]
        msg = f"{follower_username} started following you."
        cursor.execute("INSERT INTO notifications (user_id, sender_id, type, message) VALUES (%s, %s, %s, %s)", (request.followee_id, request.follower_id, 'follow', msg))
        
    db.commit()
    cursor.close()
    db.close()
    
    return {"message": f"Successfully {action}", "action": action}

@app.post("/api/posts")
async def create_post(
    user_id: int = Form(...),
    caption: str = Form(None),
    file: UploadFile = File(...)
):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # 1. Insert into post table
    cursor.execute("INSERT INTO post (user_id, caption) VALUES (%s, %s)", (user_id, caption))
    post_id = cursor.lastrowid
    
    # 2. Save the file locally
    file_extension = os.path.splitext(file.filename)[1].lower()
    is_video = file_extension in ['.mp4', '.mov', '.avi', '.mkv', '.webm']
    file_name = f"post_{post_id}{file_extension}"
    file_path = f"uploads/posts/{file_name}"
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    media_url = f"http://127.0.0.1:8000/{file_path}"
    
    # 3. Insert into photos or videos table
    if is_video:
        cursor.execute("INSERT INTO videos (video_url, post_id) VALUES (%s, %s)", (media_url, post_id))
        video_id = cursor.lastrowid
        cursor.execute("UPDATE post SET video_id = %s WHERE post_id = %s", (video_id, post_id))
    else:
        cursor.execute("INSERT INTO photos (photo_url, post_id) VALUES (%s, %s)", (media_url, post_id))
        photo_id = cursor.lastrowid
        cursor.execute("UPDATE post SET photo_id = %s WHERE post_id = %s", (photo_id, post_id))
    
    # 5. Extract and save hashtags
    if caption:
        import re
        hashtags = set(re.findall(r'#(\w+)', caption))
        for tag in hashtags:
            tag_name = tag.lower()
            cursor.execute("SELECT hashtag_id FROM hashtags WHERE hashtag_name = %s", (tag_name,))
            row = cursor.fetchone()
            if row:
                hashtag_id = row["hashtag_id"]
            else:
                cursor.execute("INSERT INTO hashtags (hashtag_name) VALUES (%s)", (tag_name,))
                hashtag_id = cursor.lastrowid
            
            cursor.execute("INSERT IGNORE INTO post_tags (post_id, hashtag_id) VALUES (%s, %s)", (post_id, hashtag_id))
            
    db.commit()
    cursor.close()
    db.close()
    
    return {"message": "Post created successfully!", "post_id": post_id}

@app.delete("/api/posts/{post_id}")
def delete_post(post_id: int, user_id: int):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    # Verify ownership
    cursor.execute("SELECT user_id FROM post WHERE post_id = %s", (post_id,))
    post = cursor.fetchone()
    if not post:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="Post not found")
        
    if post["user_id"] != user_id:
        cursor.close()
        db.close()
        raise HTTPException(status_code=403, detail="Not authorized to delete this post")
        
    # Fetch hashtag IDs associated with this post before deleting them
    cursor.execute("SELECT hashtag_id FROM post_tags WHERE post_id = %s", (post_id,))
    hashtag_rows = cursor.fetchall()
    hashtag_ids = [row["hashtag_id"] for row in hashtag_rows]
        
    # Delete dependencies manually
    cursor.execute("DELETE FROM comment_likes WHERE comment_id IN (SELECT comment_id FROM comments WHERE post_id = %s)", (post_id,))
    cursor.execute("DELETE FROM comments WHERE post_id = %s", (post_id,))
    cursor.execute("DELETE FROM post_likes WHERE post_id = %s", (post_id,))
    cursor.execute("DELETE FROM bookmarks WHERE post_id = %s", (post_id,))
    cursor.execute("DELETE FROM post_tags WHERE post_id = %s", (post_id,))
    
    # Break circular foreign key
    cursor.execute("UPDATE post SET photo_id = NULL, video_id = NULL WHERE post_id = %s", (post_id,))
    cursor.execute("DELETE FROM photos WHERE post_id = %s", (post_id,))
    cursor.execute("DELETE FROM videos WHERE post_id = %s", (post_id,))
    
    # Finally delete the post
    cursor.execute("DELETE FROM post WHERE post_id = %s", (post_id,))
    
    # Clean up orphaned hashtags
    for h_id in hashtag_ids:
        cursor.execute("SELECT COUNT(*) as count FROM post_tags WHERE hashtag_id = %s", (h_id,))
        if cursor.fetchone()["count"] == 0:
            cursor.execute("DELETE FROM hashtag_follow WHERE hashtag_id = %s", (h_id,))
            cursor.execute("DELETE FROM hashtags WHERE hashtag_id = %s", (h_id,))
    
    db.commit()
    cursor.close()
    db.close()
    
    return {"message": "Post deleted successfully"}
@app.get("/api/notifications/{user_id}")
def get_notifications(user_id: int):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    query = """
        SELECT n.*, u.username as sender_username, u.profile_photo_url as sender_photo,
               (SELECT COUNT(*) FROM follows WHERE follower_id = %s AND followee_id = n.sender_id) as is_following_back
        FROM notifications n
        JOIN users u ON n.sender_id = u.user_id
        WHERE n.user_id = %s
        ORDER BY n.created_at DESC
        LIMIT 50
    """
    cursor.execute(query, (user_id, user_id))
    notifications = cursor.fetchall()
    
    # Mark as read
    cursor.execute("UPDATE notifications SET is_read = TRUE WHERE user_id = %s", (user_id,))
    db.commit()
    
    cursor.close()
    db.close()
    
    return notifications

@app.get("/api/feed/{user_id}")
def get_feed(user_id: int):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    query = """
        SELECT 
            p.post_id, p.caption, p.created_at, 
            ph.photo_url, v.video_url, 
            u.username, u.profile_photo_url as user_photo,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
            (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = %s) as is_liked,
            (SELECT COUNT(*) FROM bookmarks WHERE post_id = p.post_id AND user_id = %s) as is_bookmarked,
            (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count
        FROM post p
        JOIN users u ON p.user_id = u.user_id
        LEFT JOIN photos ph ON p.post_id = ph.post_id
        LEFT JOIN videos v ON p.post_id = v.post_id
        WHERE p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = %s) OR p.user_id = %s
        ORDER BY p.created_at DESC
        LIMIT 50
    """
    cursor.execute(query, (user_id, user_id, user_id, user_id))
    feed = cursor.fetchall()
    
    cursor.close()
    db.close()
    return feed

@app.post("/api/posts/like")
def toggle_like(request: PostActionRequest):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT * FROM post_likes WHERE user_id = %s AND post_id = %s", (request.user_id, request.post_id))
    if cursor.fetchone():
        cursor.execute("DELETE FROM post_likes WHERE user_id = %s AND post_id = %s", (request.user_id, request.post_id))
        action = "unliked"
    else:
        cursor.execute("INSERT INTO post_likes (user_id, post_id) VALUES (%s, %s)", (request.user_id, request.post_id))
        action = "liked"
        
        # Add Notification for Like
        cursor.execute("SELECT user_id FROM post WHERE post_id = %s", (request.post_id,))
        post_row = cursor.fetchone()
        if post_row:
            post_owner = post_row["user_id"]
            if request.user_id != post_owner:
                cursor.execute("SELECT username FROM users WHERE user_id = %s", (request.user_id,))
                liker_username = cursor.fetchone()["username"]
                msg = f"{liker_username} liked your post."
                cursor.execute("INSERT INTO notifications (user_id, sender_id, type, message) VALUES (%s, %s, %s, %s)", (post_owner, request.user_id, 'like', msg))
        
    db.commit()
    cursor.close()
    db.close()
    return {"message": f"Successfully {action}", "action": action}

@app.post("/api/posts/bookmark")
def toggle_bookmark(request: PostActionRequest):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT * FROM bookmarks WHERE user_id = %s AND post_id = %s", (request.user_id, request.post_id))
    if cursor.fetchone():
        cursor.execute("DELETE FROM bookmarks WHERE user_id = %s AND post_id = %s", (request.user_id, request.post_id))
        action = "unbookmarked"
    else:
        cursor.execute("INSERT INTO bookmarks (user_id, post_id) VALUES (%s, %s)", (request.user_id, request.post_id))
        action = "bookmarked"
        
    db.commit()
    cursor.close()
    db.close()
    return {"message": f"Successfully {action}", "action": action}

@app.get("/api/posts/{post_id}/comments")
def get_comments(post_id: int, viewer_id: int = None):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    query = """
        SELECT c.comment_id as id, c.comment_text as text, c.post_id, c.user_id, c.created_at, u.username, u.profile_photo_url,
               (SELECT COUNT(*) FROM comment_likes WHERE comment_id = c.comment_id) as likes_count,
               (SELECT COUNT(*) FROM comment_likes WHERE comment_id = c.comment_id AND user_id = %s) as is_liked
        FROM comments c 
        JOIN users u ON c.user_id = u.user_id 
        WHERE c.post_id = %s 
        ORDER BY c.created_at ASC
    """
    cursor.execute(query, (viewer_id, post_id))
    comments = cursor.fetchall()
    cursor.close()
    db.close()
    return comments

@app.post("/api/posts/{post_id}/comments")
def add_comment(post_id: int, request: CommentRequest):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    cursor.execute("INSERT INTO comments (post_id, user_id, comment_text) VALUES (%s, %s, %s)", (post_id, request.user_id, request.text))
    
    # Add Notification for Comment
    cursor.execute("SELECT user_id FROM post WHERE post_id = %s", (post_id,))
    post_row = cursor.fetchone()
    if post_row:
        post_owner = post_row["user_id"]
        if request.user_id != post_owner:
            cursor.execute("SELECT username FROM users WHERE user_id = %s", (request.user_id,))
            commenter_username = cursor.fetchone()["username"]
            short_text = request.text if len(request.text) <= 50 else request.text[:47] + "..."
            msg = f"{commenter_username} commented: '{short_text}'"
            cursor.execute("INSERT INTO notifications (user_id, sender_id, type, message) VALUES (%s, %s, %s, %s)", (post_owner, request.user_id, 'comment', msg))
            
    db.commit()
    cursor.close()
    db.close()
    return {"message": "Comment added successfully!"}

class HashtagFollowRequest(BaseModel):
    user_id: int
    hashtag_id: int

@app.post("/api/hashtags/follow")
def toggle_hashtag_follow(request: HashtagFollowRequest):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT * FROM hashtag_follow WHERE user_id = %s AND hashtag_id = %s", (request.user_id, request.hashtag_id))
    existing = cursor.fetchone()
    
    if existing:
        cursor.execute("DELETE FROM hashtag_follow WHERE user_id = %s AND hashtag_id = %s", (request.user_id, request.hashtag_id))
        action = "unfollowed"
    else:
        cursor.execute("INSERT INTO hashtag_follow (user_id, hashtag_id) VALUES (%s, %s)", (request.user_id, request.hashtag_id))
        action = "followed"
        
    db.commit()
    cursor.close()
    db.close()
    return {"message": f"Successfully {action}", "action": action}

@app.get("/api/hashtags/{hashtag_name}")
def get_hashtag_posts(hashtag_name: str, viewer_id: int = None):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT * FROM hashtags WHERE hashtag_name = %s", (hashtag_name,))
    hashtag = cursor.fetchone()
    if not hashtag:
        cursor.close()
        db.close()
        raise HTTPException(status_code=404, detail="Hashtag not found")
        
    cursor.execute("SELECT COUNT(*) as follower_count FROM hashtag_follow WHERE hashtag_id = %s", (hashtag["hashtag_id"],))
    followers = cursor.fetchone()["follower_count"]
    
    is_following = False
    if viewer_id:
        cursor.execute("SELECT * FROM hashtag_follow WHERE hashtag_id = %s AND user_id = %s", (hashtag["hashtag_id"], viewer_id))
        is_following = bool(cursor.fetchone())
        
    query = """
        SELECT p.post_id, p.caption, p.created_at, ph.photo_url, v.video_url, u.username, u.profile_photo_url as user_photo,
               (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
               (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count,
               (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = %s) as is_liked,
               (SELECT COUNT(*) FROM bookmarks WHERE post_id = p.post_id AND user_id = %s) as is_bookmarked
        FROM post_tags pt
        JOIN post p ON pt.post_id = p.post_id
        JOIN users u ON p.user_id = u.user_id
        LEFT JOIN photos ph ON p.post_id = ph.post_id
        LEFT JOIN videos v ON p.post_id = v.post_id
        WHERE pt.hashtag_id = %s
        ORDER BY p.created_at DESC
        LIMIT 50
    """
    cursor.execute(query, (viewer_id, viewer_id, hashtag["hashtag_id"]))
    posts = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return {
        "hashtag_name": hashtag_name,
        "hashtag_id": hashtag["hashtag_id"],
        "followers": followers,
        "is_following": is_following,
        "posts": posts
    }

@app.post("/api/comments/like")
def toggle_comment_like(request: CommentActionRequest):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("SELECT * FROM comment_likes WHERE user_id = %s AND comment_id = %s", (request.user_id, request.comment_id))
    if cursor.fetchone():
        cursor.execute("DELETE FROM comment_likes WHERE user_id = %s AND comment_id = %s", (request.user_id, request.comment_id))
        action = "unliked"
    else:
        cursor.execute("INSERT INTO comment_likes (user_id, comment_id) VALUES (%s, %s)", (request.user_id, request.comment_id))
        action = "liked"
        
        # Add Notification for Comment Like
        cursor.execute("SELECT user_id FROM comments WHERE comment_id = %s", (request.comment_id,))
        comment_row = cursor.fetchone()
        if comment_row:
            comment_owner = comment_row["user_id"]
            if request.user_id != comment_owner:
                cursor.execute("SELECT username FROM users WHERE user_id = %s", (request.user_id,))
                liker_username = cursor.fetchone()["username"]
                msg = f"{liker_username} liked your comment."
                cursor.execute("INSERT INTO notifications (user_id, sender_id, type, message) VALUES (%s, %s, %s, %s)", (comment_owner, request.user_id, 'like', msg))
        
    db.commit()
    cursor.close()
    db.close()
    return {"message": f"Successfully {action}", "action": action}

@app.get("/api/explore/trending")
def get_trending_explore(viewer_id: int = None):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True, buffered=True)
    
    cursor.execute("""
        SELECT h.hashtag_id, h.hashtag_name, COUNT(pt.post_id) as usage_count
        FROM hashtags h
        JOIN post_tags pt ON h.hashtag_id = pt.hashtag_id
        GROUP BY h.hashtag_id, h.hashtag_name
        ORDER BY usage_count DESC
        LIMIT 5
    """)
    trending_hashtags = cursor.fetchall()
    
    for idx, tag in enumerate(trending_hashtags):
        query = """
            SELECT p.post_id, p.caption, p.created_at, ph.photo_url, v.video_url, u.username, u.profile_photo_url as user_photo,
                   (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
                   (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count,
                   (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = %s) as is_liked,
                   (SELECT COUNT(*) FROM bookmarks WHERE post_id = p.post_id AND user_id = %s) as is_bookmarked
            FROM post_tags pt
            JOIN post p ON pt.post_id = p.post_id
            JOIN users u ON p.user_id = u.user_id
            LEFT JOIN photos ph ON p.post_id = ph.post_id
            LEFT JOIN videos v ON p.post_id = v.post_id
            WHERE pt.hashtag_id = %s
            ORDER BY likes_count DESC, p.created_at DESC
            LIMIT 6
        """
        cursor.execute(query, (viewer_id, viewer_id, tag["hashtag_id"]))
        posts = cursor.fetchall()
        trending_hashtags[idx]["posts"] = posts
        
    cursor.close()
    db.close()
    return trending_hashtags

@app.get("/api/users/{user_id}/suggested")
def get_suggested_users(user_id: int):
    db = get_db_connection()
    if not db:
        raise HTTPException(status_code=500, detail="Database connection failed")
        
    cursor = db.cursor(dictionary=True, buffered=True)
    
    query = """
        SELECT user_id, username, profile_photo_url, bio
        FROM users
        WHERE user_id != %s 
        AND user_id NOT IN (
            SELECT followee_id FROM follows WHERE follower_id = %s
        )
        ORDER BY RAND()
        LIMIT 5
    """
    cursor.execute(query, (user_id, user_id))
    users = cursor.fetchall()
    
    cursor.close()
    db.close()
    return users

