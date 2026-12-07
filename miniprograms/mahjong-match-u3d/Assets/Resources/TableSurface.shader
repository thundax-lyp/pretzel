Shader "Mahjong/Table Surface"
{
    Properties
    {
        _Color ("Color", Color) = (1,1,1,1)
    }

    SubShader
    {
 Tags { "RenderType" = "Opaque" }
        Pass
        {
     CGPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "UnityCG.cginc"

 fixed4 _Color;

            struct VertexOutput
            {
            float4 position : SV_POSITION;
                half3 normal : TEXCOORD0;
            };

            VertexOutput Vert(appdata_base input)
            {
                VertexOutput output;
                output.position = UnityObjectToClipPos(input.vertex);
                output.normal = UnityObjectToWorldNormal(input.normal);
                return output;
            }

            fixed4 Frag(VertexOutput input) : SV_Target
            {
                half3 light = normalize(half3(-0.45, 0.78, -0.43));
                half shading = 0.55 + 0.45 * saturate(dot(normalize(input.normal), light));
        return fixed4(_Color.rgb * shading, 1);
            }
     ENDCG
        }
    }
}
