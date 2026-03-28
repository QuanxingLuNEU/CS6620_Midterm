#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { StorageStack } from '../lib/storage-stack';
import { ReplicatorStack } from '../lib/replicator-stack';
import { CleanerStack } from '../lib/cleaner-stack';

const app = new cdk.App();

// 1. Deploy the Storage Stack first (Buckets and DynamoDB)
const storage = new StorageStack(app, 'StorageStack', {
  // Optional: add environment for specific region if needed
  // env: { region: 'us-east-1' },
});

// 2. Deploy Replicator Stack
// We pass the bucket and table objects from the storage stack
const replicator = new ReplicatorStack(app, 'ReplicatorStack', {
  dstBucket: storage.dstBucket,
  table: storage.table,
});

// 3. Deploy Cleaner Stack
const cleaner = new CleanerStack(app, 'CleanerStack', {
  dstBucket: storage.dstBucket,
  table: storage.table,
});