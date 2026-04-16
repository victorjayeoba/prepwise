import Image from "next/image";

interface AuthIconProps {
  url: string;
}

const AuthIcon: React.FC<AuthIconProps> = ({ url }) => {
  return (
    <Image
      src={url}
      alt=""
      aria-hidden="true"
      className="w-5 h-5"
      width={24}
      height={24}
      draggable={false}
    />
  );
};

export default AuthIcon;
