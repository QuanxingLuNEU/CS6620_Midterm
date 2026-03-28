import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export class StorageStack extends cdk.Stack {
  // Export resources so other stacks can reference them
  public readonly srcBucket: s3.Bucket;
  public readonly dstBucket: s3.Bucket;
  public readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Destination Bucket: Stores copies of objects
    this.dstBucket = new s3.Bucket(this, 'BucketDst', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    /**
     * DynamoDB Table T
     * Partition Key: OriginName (The original object name in Bucket Src)
     * Sort Key: TimestampCopyKey (A combination of timestamp and copy name)
     * Using timestamp in SK allows us to easily find the "oldest" copy for a specific object.
     */
    this.table = new dynamodb.Table(this, 'TableT', {
      tableName: 'TableT',
      partitionKey: { name: 'OriginName', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'TimestampCopyKey', type: dynamodb.AttributeType.STRING },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    });

    /**
     * Global Secondary Index (GSI) for the Cleaner Lambda
     * This avoids SCAN.
     * GSI PK: Status (e.g., 'DISOWNED')
     * GSI SK: DisownedTime (Unix timestamp when the source was deleted)
     * The Cleaner will query this index for items where DisownedTime < CurrentTime - 10s.
     */
    this.table.addGlobalSecondaryIndex({
      indexName: 'DisownedIndex',
      partitionKey: { name: 'Status', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'DisownedTime', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }
}