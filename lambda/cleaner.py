import boto3
import os
import time
from boto3.dynamodb.conditions import Key

s3 = boto3.client('s3')
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ['TABLE_NAME'])
DEST_BUCKET = os.environ['DEST_BUCKET_NAME']

def lambda_handler(event, context):
    # Define the threshold: Disowned for longer than 10 seconds
    current_time = int(time.time())
    threshold_time = current_time - 10
    
    # 1. Query the Global Secondary Index (GSI) - NO SCAN USED
    # Query items where Status is 'DISOWNED' and DisownedTime < threshold
    response = table.query(
        IndexName='DisownedIndex',
        KeyConditionExpression=Key('Status').eq('DISOWNED') & Key('DisownedTime').lt(threshold_time)
    )
    
    items = response.get('Items', [])
    deleted_count = 0
    
    for item in items:
        copy_key = item['CopyObjectKey']
        origin_name = item['OriginName']
        timestamp_copy_key = item['TimestampCopyKey']
        
        try:
            # 2. Delete the physical copy from S3
            s3.delete_object(Bucket=DEST_BUCKET, Key=copy_key)
            
            # 3. Delete the record from DynamoDB permanently
            table.delete_item(
                Key={
                    'OriginName': origin_name,
                    'TimestampCopyKey': timestamp_copy_key
                }
            )
            deleted_count += 1
            print(f"Cleaned up copy: {copy_key}")
        except Exception as e:
            print(f"Failed to clean {copy_key}: {str(e)}")
            
    return {
        'statusCode': 200,
        'body': f"Cleaned up {deleted_count} disowned objects."
    }