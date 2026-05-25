const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

class RingBuffer {
  constructor(capacity = 2000) {
    this.capacity = capacity;
    this.buffer = new Array(capacity);
    this.head = 0;
    this.tail = 0;
    this.size = 0;
    this.totalEnqueued = 0;
  }

  enqueue(item) {
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.capacity;
    
    if (this.size < this.capacity) {
      this.size++;
    } else {
      this.head = (this.head + 1) % this.capacity;
    }
    
    this.totalEnqueued++;
    return true;
  }

  dequeue() {
    if (this.size === 0) return null;
    
    const item = this.buffer[this.head];
    this.head = (this.head + 1) % this.capacity;
    this.size--;
    return item;
  }

  peek() {
    if (this.size === 0) return null;
    return this.buffer[this.head];
  }

  peekN(n) {
    const result = [];
    const count = Math.min(n, this.size);
    for (let i = 0; i < count; i++) {
      const idx = (this.head + i) % this.capacity;
      result.push(this.buffer[idx]);
    }
    return result;
  }

  dequeueN(n) {
    const result = [];
    const count = Math.min(n, this.size);
    for (let i = 0; i < count; i++) {
      result.push(this.dequeue());
    }
    return result;
  }

  toArray() {
    return this.peekN(this.size);
  }

  clear() {
    this.head = 0;
    this.tail = 0;
    this.size = 0;
    this.totalEnqueued = 0;
  }

  getStats() {
    return {
      size: this.size,
      capacity: this.capacity,
      utilization: (this.size / this.capacity) * 100,
      totalEnqueued: this.totalEnqueued,
      isFull: this.size === this.capacity
    };
  }
}

class EventRecorder {
  constructor(options = {}) {
    this.ringBuffer = new RingBuffer(options.bufferCapacity || 2000);
    this.batchSize = options.batchSize || 50;
    this.flushInterval = options.flushInterval || 5000;
    this.flushTimer = null;
    this.isFlushing = false;
    this.recordIdCounter = 0;
    this.persistedRecords = [];
    this.maxPersisted = options.maxPersisted || 5000;
    this.stats = {
      totalReceived: 0,
      totalPersisted: 0,
      totalFlushes: 0,
      droppedCount: 0
    };
    
    this.startAutoFlush();
  }

  record(eventData) {
    this.recordIdCounter++;
    const record = {
      id: `${Date.now()}-${this.recordIdCounter}`,
      sequentialId: this.recordIdCounter,
      timestamp: new Date().toISOString(),
      receivedAt: Date.now(),
      ...eventData
    };
    
    const success = this.ringBuffer.enqueue(record);
    this.stats.totalReceived++;
    
    if (!success) {
      this.stats.droppedCount++;
    }
    
    return {
      success,
      record,
      bufferStats: this.ringBuffer.getStats()
    };
  }

  async flush() {
    if (this.isFlushing || this.ringBuffer.size === 0) {
      return { flushed: 0, reason: this.isFlushing ? 'already_flushing' : 'empty' };
    }
    
    this.isFlushing = true;
    
    try {
      const batch = this.ringBuffer.dequeueN(this.batchSize);
      
      if (batch.length > 0) {
        this.persistedRecords.push(...batch);
        
        if (this.persistedRecords.length > this.maxPersisted) {
          const excess = this.persistedRecords.length - this.maxPersisted;
          this.persistedRecords.splice(0, excess);
        }
        
        this.stats.totalPersisted += batch.length;
        this.stats.totalFlushes++;
        
        return {
          flushed: batch.length,
          batchId: this.stats.totalFlushes,
          persistedCount: this.persistedRecords.length
        };
      }
      
      return { flushed: 0, reason: 'no_data' };
    } finally {
      this.isFlushing = false;
    }
  }

  startAutoFlush() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    
    this.flushTimer = setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  stopAutoFlush() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  getRecords(limit = 1000) {
    return this.persistedRecords.slice(-limit);
  }

  getPendingCount() {
    return this.ringBuffer.size;
  }

  getStats() {
    return {
      ...this.stats,
      buffer: this.ringBuffer.getStats(),
      pendingCount: this.ringBuffer.size,
      persistedCount: this.persistedRecords.length
    };
  }

  clear() {
    this.ringBuffer.clear();
    this.persistedRecords = [];
    this.recordIdCounter = 0;
    this.stats = {
      totalReceived: 0,
      totalPersisted: 0,
      totalFlushes: 0,
      droppedCount: 0
    };
  }

  async shutdown() {
    this.stopAutoFlush();
    await this.flush();
  }
}

const eventRecorder = new EventRecorder({
  bufferCapacity: 2000,
  batchSize: 50,
  flushInterval: 3000,
  maxPersisted: 5000
});

const infectionParams = {
  pathogenCount: 5,
  inflammationLevel: 0.3,
  chemokineStrength: 0.8
};

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/infection-params', (req, res) => {
  res.json(infectionParams);
});

app.post('/api/infection-params', (req, res) => {
  Object.assign(infectionParams, req.body);
  res.json({ success: true, params: infectionParams });
});

app.get('/api/records', (req, res) => {
  const limit = parseInt(req.query.limit) || 1000;
  const records = eventRecorder.getRecords(limit);
  res.json({
    success: true,
    records,
    count: records.length,
    stats: eventRecorder.getStats()
  });
});

app.post('/api/records', (req, res) => {
  const result = eventRecorder.record(req.body);
  res.json({
    success: result.success,
    recordId: result.record.id,
    queueStats: {
      pending: eventRecorder.getPendingCount(),
      total: eventRecorder.stats.totalReceived
    }
  });
});

app.post('/api/records/flush', async (req, res) => {
  const result = await eventRecorder.flush();
  res.json({
    success: true,
    ...result,
    stats: eventRecorder.getStats()
  });
});

app.get('/api/records/stats', (req, res) => {
  res.json({
    success: true,
    stats: eventRecorder.getStats()
  });
});

app.delete('/api/records', (req, res) => {
  eventRecorder.clear();
  res.json({ success: true, message: 'All records cleared' });
});

process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  await eventRecorder.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await eventRecorder.shutdown();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log('事件记录系统已启动：');
  console.log(`  - 环形缓冲区容量: 2000`);
  console.log(`  - 批量写入大小: 50`);
  console.log(`  - 自动刷新间隔: 3000ms`);
});
