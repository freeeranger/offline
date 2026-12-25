import { codegenNativeComponent, type CodegenTypes, type ColorValue, type HostComponent, type ViewProps } from 'react-native';

export interface NativeProps extends ViewProps {
  /** Which one of flames, in src/flames.ts. */
  stage: CodegenTypes.Int32;
  /** From the outside in. */
  outer: ColorValue;
  middle: ColorValue;
  inner: ColorValue;
  core: ColorValue;
  /** Then it has sparks too. */
  moving: boolean;
  /** How far into the loop it starts, 0 to 1, so that two side by side differ. */
  ahead: CodegenTypes.Float;
}

/** Drawn by android/app/src/main/java/dev/freeranger/offline/Flames.kt. */
export default codegenNativeComponent<NativeProps>('OfflineFlame') as HostComponent<NativeProps>;
