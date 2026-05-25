class VelocityController {
    constructor(options = {}) {
        this.maxSpeed = options.maxSpeed || 8.0;
        this.maxAcceleration = options.maxAcceleration || 0.5;
        this.smoothingFactor = options.smoothingFactor || 0.15;
        this.interpolationMethod = options.interpolationMethod || 'lerp';
        
        this.currentVx = 0;
        this.currentVy = 0;
        this.targetVx = 0;
        this.targetVy = 0;
        
        this.history = [];
        this.maxHistoryLength = 10;
    }

    setTarget(vx, vy) {
        const speed = Math.sqrt(vx * vx + vy * vy);
        if (speed > this.maxSpeed && speed > 0) {
            const scale = this.maxSpeed / speed;
            this.targetVx = vx * scale;
            this.targetVy = vy * scale;
        } else {
            this.targetVx = vx;
            this.targetVy = vy;
        }
    }

    clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    lerp(current, target, factor) {
        return current + (target - current) * factor;
    }

    smoothDamp(current, target, factor) {
        const delta = target - current;
        const clampedDelta = this.clamp(delta, -this.maxAcceleration, this.maxAcceleration);
        return current + clampedDelta * factor;
    }

    exponentialSmoothing(current, target, alpha) {
        return current * (1 - alpha) + target * alpha;
    }

    springDamping(current, target, stiffness = 0.2, damping = 0.8) {
        const force = (target - current) * stiffness;
        return (current + force) * damping;
    }

    update() {
        this.history.push({
            vx: this.currentVx,
            vy: this.currentVy,
            targetVx: this.targetVx,
            targetVy: this.targetVy
        });
        
        if (this.history.length > this.maxHistoryLength) {
            this.history.shift();
        }
        
        switch (this.interpolationMethod) {
            case 'lerp':
                this.currentVx = this.lerp(this.currentVx, this.targetVx, this.smoothingFactor);
                this.currentVy = this.lerp(this.currentVy, this.targetVy, this.smoothingFactor);
                break;
            case 'smoothDamp':
                this.currentVx = this.smoothDamp(this.currentVx, this.targetVx, this.smoothingFactor);
                this.currentVy = this.smoothDamp(this.currentVy, this.targetVy, this.smoothingFactor);
                break;
            case 'exponential':
                this.currentVx = this.exponentialSmoothing(this.currentVx, this.targetVx, this.smoothingFactor);
                this.currentVy = this.exponentialSmoothing(this.currentVy, this.targetVy, this.smoothingFactor);
                break;
            case 'spring':
                this.currentVx = this.springDamping(this.currentVx, this.targetVx);
                this.currentVy = this.springDamping(this.currentVy, this.targetVy);
                break;
            default:
                this.currentVx = this.targetVx;
                this.currentVy = this.targetVy;
        }
        
        const currentSpeed = Math.sqrt(this.currentVx ** 2 + this.currentVy ** 2);
        if (currentSpeed > this.maxSpeed) {
            const scale = this.maxSpeed / currentSpeed;
            this.currentVx *= scale;
            this.currentVy *= scale;
        }
        
        return {
            vx: this.currentVx,
            vy: this.currentVy,
            speed: currentSpeed
        };
    }

    getVelocity() {
        return {
            vx: this.currentVx,
            vy: this.currentVy,
            speed: Math.sqrt(this.currentVx ** 2 + this.currentVy ** 2)
        };
    }

    getTargetVelocity() {
        return {
            vx: this.targetVx,
            vy: this.targetVy,
            speed: Math.sqrt(this.targetVx ** 2 + this.targetVy ** 2)
        };
    }

    getStats() {
        const current = this.getVelocity();
        const target = this.getTargetVelocity();
        
        return {
            currentSpeed: current.speed,
            targetSpeed: target.speed,
            maxSpeed: this.maxSpeed,
            speedRatio: current.speed / this.maxSpeed,
            acceleration: Math.abs(current.speed - (this.history.length > 1 
                ? Math.sqrt(this.history[this.history.length - 2].vx ** 2 + this.history[this.history.length - 2].vy ** 2)
                : 0)),
            method: this.interpolationMethod
        };
    }

    reset() {
        this.currentVx = 0;
        this.currentVy = 0;
        this.targetVx = 0;
        this.targetVy = 0;
        this.history = [];
    }

    setMaxSpeed(speed) {
        this.maxSpeed = Math.max(0, speed);
    }

    setSmoothingFactor(factor) {
        this.smoothingFactor = this.clamp(factor, 0.01, 1.0);
    }

    setInterpolationMethod(method) {
        const validMethods = ['lerp', 'smoothDamp', 'exponential', 'spring', 'none'];
        if (validMethods.includes(method)) {
            this.interpolationMethod = method;
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = VelocityController;
}
