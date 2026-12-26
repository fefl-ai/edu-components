export type CylinderParams = {radius:number;height:number;progress:number};
export type CylinderModel = ReturnType<typeof cylinderNet>;
export type CylinderPoint = [number,number,number];
export const CYLINDER_STEPS = [0,30,65,100] as const;
export const CYLINDER_DEFAULT = {radius:2,height:5,progress:65};

export function cylinderNet(params:CylinderParams) {
  const {radius,height,progress}=params;
  if(Object.keys(params).some(k=>!Object.hasOwn(CYLINDER_DEFAULT,k))
    || !Number.isFinite(radius)||radius<1||radius>4
    || !Number.isFinite(height)||height<2||height>8
    || !Number.isFinite(progress)||progress<0||progress>100)
    throw new RangeError("底面半径限 1–4 cm，高限 2–8 cm，展开程度限 0–100%");
  const perimeter=2*Math.PI*radius;
  const sideArea=perimeter*height;
  const baseArea=Math.PI*radius**2;
  const hinge=Math.min(1,progress/30)*Math.PI/2;
  const curvature=Math.min(1,(100-progress)/70)/radius;
  return {radius,height,progress,perimeter,sideArea,baseArea,totalArea:sideArea+2*baseArea,hinge,curvature};
}

// Arc length s is the surface coordinate. The midpoint generator remains at z=0.
// The half-angle identity avoids cancellation near a flat sheet.
export function sidePoint(model:CylinderModel,u:number,end:-1|1):CylinderPoint {
  const s=(u-.5)*model.perimeter;
  const k=model.curvature;
  const a=k*s;
  return [k?Math.sin(a)/k:s,end*model.height/2,k?2*Math.sin(a/2)**2/k:0];
}

// Each rigid disk rotates out about the tangent through the middle generator.
// distance is measured from that hinge in multiples of the base radius.
export function capPoint(model:CylinderModel,sign:-1|1,distance:number):CylinderPoint {
  const d=distance*model.radius;
  return [0,sign*(model.height/2+Math.sin(model.hinge)*d),Math.cos(model.hinge)*d];
}
