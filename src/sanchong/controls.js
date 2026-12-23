// One key for brake and drift (Space, the pad's drift button, the screen button).
// Steering at speed while holding it drifts; going straight it brakes, and keeps
// braking into reverse like S. A drift lasts until the key is released.
export const DRIFT_FROM_KMH=25;
const STEERING=.25;

export function makeBrakeDriftKey(){
  let drifting=false;
  return (intent,kmh)=>{
    if(!intent.handbrake){drifting=false;return intent;}
    if(kmh<8)drifting=false;
    if(Math.abs(intent.steer)>STEERING&&kmh>DRIFT_FROM_KMH)drifting=true;
    if(drifting)return intent;
    // Gas held at the same time stops the car without reversing.
    return {...intent,handbrake:false,throttle:-1,brakeOnly:Boolean(intent.brakeOnly)||intent.throttle>0};
  };
}
