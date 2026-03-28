import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import * as path from 'path';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as iam from 'aws-cdk-lib/aws-iam';

interface ReplicatorStackProps extends cdk.StackProps {
  dstBucket: s3.IBucket;
  table: dynamodb.ITable;
}

export class ReplicatorStack extends cdk.Stack {
    public readonly srcBucket: s3.Bucket;

    constructor(scope: Construct, id: string, props: ReplicatorStackProps) {
        super(scope, id, props);

        this.srcBucket = new s3.Bucket(this, 'BucketSrc', {
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
        });

        // Create the Replicator Lambda function
        const replicatorLambda = new lambda.Function(this, 'ReplicatorHandler', {
        runtime: lambda.Runtime.PYTHON_3_12,
        handler: 'replicator.lambda_handler',
        code: lambda.Code.fromAsset(path.join(__dirname, '../lambda')),
        environment: {
            DEST_BUCKET_NAME: props.dstBucket.bucketName,
            TABLE_NAME: props.table.tableName,
        },
        });

        this.srcBucket.addEventNotification(s3.EventType.OBJECT_CREATED, new s3n.LambdaDestination(replicatorLambda));
        this.srcBucket.addEventNotification(s3.EventType.OBJECT_REMOVED, new s3n.LambdaDestination(replicatorLambda));

        // Grant permissions to the Lambda
        this.srcBucket.grantRead(replicatorLambda);
        props.dstBucket.grantReadWrite(replicatorLambda);
        props.table.grantReadWriteData(replicatorLambda);

    }
}