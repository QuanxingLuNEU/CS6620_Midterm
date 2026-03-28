import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
interface ReplicatorStackProps extends cdk.StackProps {
    srcBucket: s3.IBucket;
    dstBucket: s3.IBucket;
    table: dynamodb.ITable;
}
export declare class ReplicatorStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props: ReplicatorStackProps);
}
export {};
