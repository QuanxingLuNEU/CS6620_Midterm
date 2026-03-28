import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import { Construct } from 'constructs';
import * as path from 'path';

interface CleanerStackProps extends cdk.StackProps {
  dstBucket: s3.IBucket;
  table: dynamodb.ITable;
}

export class CleanerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CleanerStackProps) {
    super(scope, id, props);

    // Create the Cleaner Lambda function
    const cleanerLambda = new lambda.Function(this, 'CleanerHandler', {
    runtime: lambda.Runtime.PYTHON_3_12,
    handler: 'cleaner.lambda_handler',
    code: lambda.Code.fromAsset(path.join(__dirname, '../lambda')), 
    environment: {
        DEST_BUCKET_NAME: props.dstBucket.bucketName,
        TABLE_NAME: props.table.tableName,
    },
    });

    // Grant permissions to delete objects and query/update table
    props.dstBucket.grantDelete(cleanerLambda);
    props.table.grantReadWriteData(cleanerLambda);

    // Trigger Cleaner every 1 minute using EventBridge
    const rule = new events.Rule(this, 'Rule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(1)),
    });
    rule.addTarget(new targets.LambdaFunction(cleanerLambda));
  }
}