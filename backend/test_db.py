import traceback
from main import get_db_connection

db = get_db_connection()
cursor = db.cursor(dictionary=True, buffered=True)

try:
    cursor.execute("INSERT INTO comments (post_id, user_id, text) VALUES (%s, %s, %s)", (1, 1, 'test'))
    db.commit()
    print('Insert comment successful')
except Exception as e:
    print('Error inserting comment:', e)

try:
    cursor.execute("SELECT user_id FROM post WHERE post_id = %s", (1,))
    post_row = cursor.fetchone()
    print('post_row:', post_row)
except Exception as e:
    print('Error selecting post:', e)
