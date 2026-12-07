Shader "Mahjong/Printed Tile"
{
    Properties
    {
        _MainTex ("Tile Artwork", 2D) = "white" {}
    }

    SubShader
    {
        Tags { "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Pass
        {
            CGPROGRAM
       #pragma vertex Vert
            #pragma fragment Frag
    #include "UnityCG.cginc"

            sampler2D _MainTex;
        float4 _MainTex_ST;

            struct VertexOutput
     {
                float4 position : SV_POSITION;
 float2 uv : TEXCOORD0;
            };

            VertexOutput Vert(appdata_base input)
            {
                VertexOutput output;
                output.position = UnityObjectToClipPos(input.vertex);
                output.uv = TRANSFORM_TEX(input.texcoord, _MainTex);
                return output;
            }

            fixed4 Frag(VertexOutput input) : SV_Target
            {
                fixed4 color = tex2D(_MainTex, input.uv);
                clip(color.a - 0.4);
            return fixed4(color.rgb, 1);
            }
 ENDCG
        }
    }
}
