import traceback
from main import get_db_connection

db = get_db_connection()
cursor = db.cursor(dictionary=True, buffered=True)

try:
    cursor.execute("SELECT * FROM post_likes WHERE user_id = %s AND post_id = %s", (1, 1))
    if cursor.fetchone():
        cursor.execute("DELETE FROM post_likes WHERE user_id = %s AND post_id = %s", (1, 1))
        action = "unliked"
    else:
        cursor.execute("INSERT INTO post_likes (user_id, post_id) VALUES (%s, %s)", (1, 1))
        action = "liked"
        
        cursor.execute("SELECT user_id FROM post WHERE post_id = %s", (1,))
        post_row = cursor.fetchone()
        if post_row:
            post_owner = post_row["user_id"]
            if 1 != post_owner:
                cursor.execute("SELECT username FROM users WHERE user_id = %s", (1,))
                liker_username = cursor.fetchone()["username"]
                msg = f"{liker_username} liked your post."
                cursor.execute("INSERT INTO notifications (user_id, sender_id, type, message) VALUES (%s, %s, %s, %s)", (post_owner, 1, 'like', msg))
        
    db.commit()
    print("Success")
except Exception as e:
    traceback.print_exc()
