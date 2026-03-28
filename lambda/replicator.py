import boto3
import os
import time
import uuid
from boto3.dynamodb.conditions import Key

# Initialize AWS clients
s3 = boto3.client('s3')
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ['TABLE_NAME'])
DEST_BUCKET = os.environ['DEST_BUCKET_NAME']

def lambda_handler(event, context):
    for record in event['Records']:
        event_name = record['eventName']
        src_bucket = record['s3']['bucket']['name']
        origin_key = record['s3']['object']['key']
        
        # Determine if it's a PUT or DELETE event
        if 'ObjectCreated' in event_name:
            handle_put(src_bucket, origin_key)
        elif 'ObjectRemoved' in event_name:
            handle_delete(origin_key)

    return {'statusCode': 200}

def handle_put(src_bucket, origin_key):
    # 1. Generate a unique copy name with timestamp and UUID
    timestamp = int(time.time())
    copy_key = f"copy_{timestamp}_{uuid.uuid4().hex[:6]}_{origin_key}"
    
    # 2. Copy the object to Destination Bucket
    s3.copy_object(
        Bucket=DEST_BUCKET,
        Key=copy_key,
        CopySource={'Bucket': src_bucket, 'Key': origin_key}
    )
    
    # 3. Check existing ACTIVE copies for this origin object
    # DynamoDB will return items sorted by TimestampCopyKey (our Sort Key)
    response = table.query(
        KeyConditionExpression=Key('OriginName').eq(origin_key)
    )
    # We only care about ACTIVE copies
    active_items = [item for item in response.get('Items', []) if item.get('Status') == 'ACTIVE']
    
    # 4. If there are already 3 copies, delete the oldest one
    if len(active_items) >= 3:
        # Since they are sorted by timestamp in the Sort Key, the first one is the oldest
        oldest_item = active_items[0]
        
        # Physical delete from S3
        s3.delete_object(Bucket=DEST_BUCKET, Key=oldest_item['CopyObjectKey'])
        
        # Remove the record of the oldest copy from DynamoDB
        table.delete_item(
            Key={
                'OriginName': oldest_item['OriginName'],
                'TimestampCopyKey': oldest_item['TimestampCopyKey']
            }
        )

    # 5. Record the new copy in DynamoDB
    table.put_item(
        Item={
            'OriginName': origin_key,
            'TimestampCopyKey': f"{timestamp}#{copy_key}",
            'CopyObjectKey': copy_key,
            'Status': 'ACTIVE'
        }
    )

def handle_delete(origin_key):
    # Find all copies related to this deleted source object
    response = table.query(
        KeyConditionExpression=Key('OriginName').eq(origin_key)
    )
    items = response.get('Items', [])
    
    disowned_time = int(time.time())
    
    # Mark each copy as DISOWNED and record the time
    for item in items:
        table.update_item(
            Key={
                'OriginName': item['OriginName'],
                'TimestampCopyKey': item['TimestampCopyKey']
            },
            # 'Status' is a reserved word, so we use #s as a placeholder
            UpdateExpression="SET #s = :s, DisownedTime = :t",
            ExpressionAttributeNames={'#s': 'Status'},
            ExpressionAttributeValues={
                ':s': 'DISOWNED',
                ':t': disowned_time
            }
        )