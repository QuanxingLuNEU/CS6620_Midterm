import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
interface CleanerStackProps extends cdk.StackProps {
    dstBucket: s3.IBucket;
    table: dynamodb.ITable;
}
export declare class CleanerStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props: CleanerStackProps);
}
export {};
